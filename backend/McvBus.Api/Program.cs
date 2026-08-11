using System.Text;
using FluentValidation;
using FluentValidation.AspNetCore;
using Hangfire;
using Hangfire.SqlServer;
using McvBus.Api.Authorization;
using McvBus.Api.Hubs;
using McvBus.Api.Middleware;
using McvBus.Api.Services;
using McvBus.Application.Interfaces;
using McvBus.Application.Options;
using McvBus.Application.Services;
using McvBus.Domain.Constants;
using McvBus.Application.Jobs;
using McvBus.Domain.Interfaces;
using McvBus.Infrastructure.Persistence;
using McvBus.Infrastructure.Persistence.Interceptors;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using System.Threading.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi.Models;
using Serilog;

Log.Logger = new LoggerConfiguration()
    .WriteTo.Console()
    .CreateBootstrapLogger();

try
{
    System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler.DefaultInboundClaimTypeMap.Clear();
    var builder = WebApplication.CreateBuilder(args);

    // Serilog
    builder.Host.UseSerilog((ctx, services, cfg) => cfg
        .ReadFrom.Configuration(ctx.Configuration)
        .ReadFrom.Services(services)
        .Enrich.FromLogContext()
        .WriteTo.Console()
        .WriteTo.File("logs/mcvbus-.log", rollingInterval: RollingInterval.Day));

    // Options
    var jwtSection = builder.Configuration.GetSection(JwtOptions.Section);
    builder.Services.Configure<JwtOptions>(jwtSection);
    builder.Services.Configure<FirebaseOptions>(builder.Configuration.GetSection(FirebaseOptions.Section));
    builder.Services.Configure<OsrmOptions>(builder.Configuration.GetSection(OsrmOptions.Section));

    // DbContext
    builder.Services.AddScoped<AuditSaveChangesInterceptor>();
    builder.Services.AddDbContext<AppDbContext>((sp, opts) =>
    {
        opts.UseSqlServer(builder.Configuration.GetConnectionString("Default"),
            sql =>
            {
                sql.EnableRetryOnFailure(5, TimeSpan.FromSeconds(30), null);
                sql.CommandTimeout(30);
            });
        opts.AddInterceptors(sp.GetRequiredService<AuditSaveChangesInterceptor>());
    });

    // Authentication – JWT Bearer
    var jwtOpts = jwtSection.Get<JwtOptions>()!;
    builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
        .AddJwtBearer(opts =>
        {
            opts.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidateAudience = true,
                ValidateLifetime = true,
                ValidateIssuerSigningKey = true,
                ValidIssuer = jwtOpts.Issuer,
                ValidAudience = jwtOpts.Audience,
                IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOpts.SecretKey)),
                ClockSkew = TimeSpan.Zero,
            };
            // Allow token in query string for SignalR hubs
            opts.Events = new JwtBearerEvents
            {
                OnMessageReceived = ctx =>
                {
                    var token = ctx.Request.Query["access_token"];
                    if (!string.IsNullOrEmpty(token) && ctx.Request.Path.StartsWithSegments("/hubs"))
                        ctx.Token = token;
                    return Task.CompletedTask;
                }
            };
        });

    builder.Services.AddAuthorization(opts =>
    {
        opts.AddPolicy("Role:SuperAdmin", p => p.RequireAssertion(ctx => ctx.User.HasClaim("role", RoleName.SuperAdmin) || ctx.User.HasClaim(System.Security.Claims.ClaimTypes.Role, RoleName.SuperAdmin)));
        opts.AddPolicy("Role:Admin",     p => p.RequireAssertion(ctx => ctx.User.HasClaim("role", RoleName.Admin) || ctx.User.HasClaim(System.Security.Claims.ClaimTypes.Role, RoleName.Admin)));
        opts.AddPolicy("Role:Driver",    p => p.RequireAssertion(ctx => ctx.User.HasClaim("role", RoleName.Driver) || ctx.User.HasClaim(System.Security.Claims.ClaimTypes.Role, RoleName.Driver)));
        opts.AddPolicy("Role:Employee",  p => p.RequireAssertion(ctx => ctx.User.HasClaim("role", RoleName.Employee) || ctx.User.HasClaim(System.Security.Claims.ClaimTypes.Role, RoleName.Employee)));
        foreach (var key in PermissionKeys.All)
            opts.AddPolicy($"Perm:{key}", p => p.AddRequirements(new PermissionRequirement(key)));
    });
    builder.Services.AddSingleton<IAuthorizationHandler, PermissionAuthorizationHandler>();

    // Rate limiting
    builder.Services.AddRateLimiter(opts =>
    {
        opts.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

        // Emit Retry-After on every rejection
        opts.OnRejected = async (ctx, ct) =>
        {
            if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                ctx.HttpContext.Response.Headers.RetryAfter =
                    ((int)retryAfter.TotalSeconds).ToString();
            ctx.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
            await ctx.HttpContext.Response.WriteAsync("Too many requests.", ct);
        };

        // 5 per 15 minutes per IP on login (keyed on IP, not user — pre-auth)
        opts.AddPolicy("Login", context =>
            RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: context.Connection.RemoteIpAddress?.ToString() ?? "anon",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(15),
                    PermitLimit = 5,
                    QueueLimit = 0,
                }));

        // 20 per minute per driver on location ingestion
        opts.AddPolicy("LocationIngestion", context =>
            RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: context.User.FindFirst("sub")?.Value ?? context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value ?? context.Connection.Id,
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 20,
                    QueueLimit = 0,
                }));

        // 10 per hour per admin on broadcast
        opts.AddPolicy("Broadcast", context =>
            RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: context.User.FindFirst("sub")?.Value ?? context.Connection.Id,
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromHours(1),
                    PermitLimit = 10,
                    QueueLimit = 0,
                }));

        // 300 per minute per user — global default
        opts.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            RateLimitPartition.GetFixedWindowLimiter(
                partitionKey: context.User.FindFirst("sub")?.Value
                           ?? context.User.FindFirst(System.Security.Claims.ClaimTypes.NameIdentifier)?.Value
                           ?? context.Connection.RemoteIpAddress?.ToString()
                           ?? "anon",
                factory: _ => new FixedWindowRateLimiterOptions
                {
                    Window = TimeSpan.FromMinutes(1),
                    PermitLimit = 300,
                    QueueLimit = 0,
                }));
    });

    // CORS
    // In development: allow any localhost origin (Flutter web uses a random port each run).
    // In production: restrict to the explicit list in appsettings.json Cors:AllowedOrigins.
    var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
    builder.Services.AddCors(opts =>
        opts.AddDefaultPolicy(p =>
        {
            if (builder.Environment.IsDevelopment())
                p.SetIsOriginAllowed(origin =>
                    Uri.TryCreate(origin, UriKind.Absolute, out var uri) &&
                    (uri.Host == "localhost" || uri.Host == "127.0.0.1"))
                 .AllowAnyHeader()
                 .AllowAnyMethod()
                 .AllowCredentials();
            else
                p.WithOrigins(allowedOrigins)
                 .AllowAnyHeader()
                 .AllowAnyMethod()
                 .AllowCredentials();
        }));

    // Swagger
    builder.Services.AddEndpointsApiExplorer();
    builder.Services.AddSwaggerGen(c =>
    {
        c.SwaggerDoc("v1", new OpenApiInfo
        {
            Title       = "McvBus API",
            Version     = "v1",
            Description = "MCV Smart Employee Bus Management System — backend API for employee, driver, and admin actors.",
        });
        c.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
        {
            Name        = "Authorization",
            Type        = SecuritySchemeType.Http,
            Scheme      = "bearer",
            BearerFormat = "JWT",
            In          = ParameterLocation.Header,
            Description = "5-minute access token obtained from POST /api/v1/auth/login.",
        });
        c.AddSecurityRequirement(new OpenApiSecurityRequirement
        {
            {
                new OpenApiSecurityScheme
                {
                    Reference = new OpenApiReference { Type = ReferenceType.SecurityScheme, Id = "Bearer" }
                },
                []
            }
        });
        // Include XML comments from this project
        var xmlFile = $"{System.Reflection.Assembly.GetExecutingAssembly().GetName().Name}.xml";
        var xmlPath = Path.Combine(AppContext.BaseDirectory, xmlFile);
        if (File.Exists(xmlPath))
            c.IncludeXmlComments(xmlPath);
    });

    // Hangfire
    builder.Services.AddHangfire(cfg => cfg
        .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
        .UseSimpleAssemblyNameTypeSerializer()
        .UseRecommendedSerializerSettings()
        .UseSqlServerStorage(builder.Configuration.GetConnectionString("Default")));
    builder.Services.AddHangfireServer();

    // Background jobs
    builder.Services.AddSingleton<IJobExecutionLog, JobExecutionLog>();
    builder.Services.AddScoped<StaleTripMonitorJob>();
    builder.Services.AddScoped<DelayAlertJob>();
    builder.Services.AddScoped<SegmentStatsAggregationJob>();
    builder.Services.AddScoped<LocationArchivalJob>();
    builder.Services.AddScoped<DataPurgeJob>();

    // Controllers + FluentValidation
    builder.Services.AddControllers()
        .AddJsonOptions(opts =>
        {
            // Accept enum values as either their string name ("RouteChange") or integer (1).
            // This lets mobile/dashboard send human-readable names instead of raw integers.
            opts.JsonSerializerOptions.Converters.Add(
                new System.Text.Json.Serialization.JsonStringEnumConverter());
        });
    builder.Services.AddFluentValidationAutoValidation();
    builder.Services.AddValidatorsFromAssemblyContaining<McvBus.Application.IApplicationAssemblyMarker>();

    // AutoMapper
    builder.Services.AddAutoMapper(typeof(McvBus.Application.IApplicationAssemblyMarker).Assembly);

    // Infrastructure services
    builder.Services.AddHttpContextAccessor();
    builder.Services.AddScoped<CurrentUserService>();
    builder.Services.AddScoped<ICurrentUserService>(sp => sp.GetRequiredService<CurrentUserService>());
    builder.Services.AddScoped<IAuditContext>(sp => sp.GetRequiredService<CurrentUserService>());
    builder.Services.AddScoped<IPasswordHasher, PasswordHasher>();
    builder.Services.AddScoped<ITokenService, TokenService>();
    builder.Services.AddScoped<IAuthService, AuthService>();
    builder.Services.AddScoped<IUserService, UserService>();
    builder.Services.AddScoped<IPermissionService, PermissionService>();
    builder.Services.AddScoped<ICacheService, CacheService>();
    builder.Services.AddScoped<IStopService, StopService>();
    builder.Services.AddScoped<IRouteService, RouteService>();
    builder.Services.AddScoped<IBusService, BusService>();
    builder.Services.AddScoped<ITripSchedulingService, TripSchedulingService>();
    builder.Services.AddScoped<ITripService, TripService>();
    builder.Services.AddScoped<ITripLocationService, TripLocationService>();
    builder.Services.AddScoped<IRequestService, RequestService>();
    builder.Services.AddScoped<IIncidentService, IncidentService>();
    builder.Services.AddScoped<IRatingAttendanceService, RatingAttendanceService>();
    builder.Services.AddScoped<IReportService, ReportService>();
    builder.Services.AddScoped<IPushSender, FirebasePushSender>();
    builder.Services.AddScoped<INotificationService, NotificationService>();

    // SignalR
    builder.Services.AddSignalR();
    builder.Services.AddScoped<ITrackingHubContext, TrackingHubContext>();

    // Memory cache (for routes, stops, permissions – never for live data)
    builder.Services.AddMemoryCache();

    var app = builder.Build();

    // Middleware pipeline
    app.UseSerilogRequestLogging();
    app.UseMiddleware<GlobalExceptionMiddleware>();

    // Swagger UI available in all envs; restrict by network/reverse-proxy in production
    app.UseSwagger();
    app.UseSwaggerUI(c =>
    {
        c.SwaggerEndpoint("/swagger/v1/swagger.json", "McvBus API v1");
        c.RoutePrefix = "swagger";
    });

    app.UseHsts();
    app.UseHttpsRedirection();
    app.UseCors();
    app.UseAuthentication();
    app.UseAuthorization();
    app.UseRateLimiter();
    app.MapControllers();
    app.MapHub<TrackingHub>("/hubs/tracking");

    // Hangfire dashboard — SuperAdmin only
    app.UseHangfireDashboard("/jobs", new DashboardOptions
    {
        Authorization = [new HangfireSuperAdminFilter()]
    });

    // Register recurring jobs after the HTTP server is up so the Hangfire schema
    // install (which runs during Build) has fully released its locks before we
    // attempt to acquire the distributed lock for AddOrUpdate.
    app.Lifetime.ApplicationStarted.Register(() =>
    {
        try
        {
            var recurring = app.Services.GetRequiredService<IRecurringJobManager>();
            recurring.AddOrUpdate<StaleTripMonitorJob>(
                "stale-trip-monitor",
                j => j.ExecuteAsync(),
                Cron.Minutely());
            recurring.AddOrUpdate<DelayAlertJob>(
                "delay-alert",
                j => j.ExecuteAsync(),
                Cron.Minutely());
            recurring.AddOrUpdate<LocationArchivalJob>(
                "location-archival",
                j => j.ExecuteAsync(),
                Cron.Daily(2));
            recurring.AddOrUpdate<DataPurgeJob>(
                "data-purge",
                j => j.ExecuteAsync(),
                Cron.Weekly(DayOfWeek.Sunday, 3));
            Log.Information("Hangfire recurring jobs registered.");
        }
        catch (Exception ex)
        {
            Log.Warning(ex, "Hangfire recurring job registration failed — jobs will be registered on next startup.");
        }
    });

    // Seed default admin
    using (var scope = app.Services.CreateScope())
    {
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var hasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
        if (!db.Users.Any(u => u.EmployeeNumber == "admin"))
        {
            db.Users.Add(new McvBus.Domain.Entities.User
            {
                EmployeeNumber = "admin",
                FullName = "System Administrator",
                PasswordHash = hasher.Hash("Admin@123"),
                RoleId = 1 // SuperAdmin
            });
            db.SaveChanges();
        }
    }

    app.Run();
}
catch (Exception ex) when (ex is not HostAbortedException)
{
    Log.Fatal(ex, "Application startup failed");
}
finally
{
    Log.CloseAndFlush();
}

// Required for WebApplicationFactory in integration tests
public partial class Program { }
