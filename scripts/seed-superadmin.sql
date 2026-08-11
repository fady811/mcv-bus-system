/* ============================================================================
   Create the first SuperAdmin account.
   Run once after applying the InitialIdentity migration.

   The hash below is a real ASP.NET Core Identity v3 hash (PasswordHasher<object>,
   the same hasher McvBus.Application.Services.PasswordHasher wraps) for the
   password "ChangeMe@2024" — verified against a running instance on 2026-08-11.
   Use the /auth/change-password endpoint to rotate it on first login.
   ============================================================================ */

DECLARE @RoleId   TINYINT = 1;  -- SuperAdmin
DECLARE @EmpNo    NVARCHAR(20)  = 'SYS-00001';
DECLARE @FullName NVARCHAR(100) = 'System Administrator';
-- Replace with a hash produced by IPasswordHasher before running:
DECLARE @PwdHash  NVARCHAR(MAX) = 'AQAAAAIAAYagAAAAEIzByOvWzPgegsTcLzmqXXGpNtAadBLdU+D44cxMOnVmhUKR9bIweEy4CrsIMQ9+/A==';

IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = @EmpNo)
BEGIN
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, IsActive, CreatedAt, CanSelectOwnRoute)
    VALUES (@EmpNo, @FullName, @PwdHash, @RoleId, 1, SYSUTCDATETIME(), 1);
    PRINT 'SuperAdmin created.';
END
ELSE
    PRINT 'SuperAdmin already exists — skipped.'; 