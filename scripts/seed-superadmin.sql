/* ============================================================================
   Create the first SuperAdmin account.
   Run once after applying the InitialIdentity migration.

   The hash below is ASP.NET Core Identity v3 format for the password
   "ChangeMe@2024" — replace with a real hash generated at runtime.
   Use the /auth/change-password endpoint to rotate it on first login.

   To generate a proper hash at startup, call IPasswordHasher.Hash() from
   a one-off CLI command instead of storing a static hash here.
   ============================================================================ */

DECLARE @RoleId   TINYINT = 1;  -- SuperAdmin
DECLARE @EmpNo    NVARCHAR(20)  = 'SYS-00001';
DECLARE @FullName NVARCHAR(100) = 'System Administrator';
-- Replace with a hash produced by IPasswordHasher before running:
DECLARE @PwdHash  NVARCHAR(MAX) = 'AQAAAAIAAYagAAAAECON6mu0PWdJeDXKucm+EJhNNMpkbAAY4eGeKb3tF/813AfXPdQs0OZx+iuxaCHwHA==';

IF NOT EXISTS (SELECT 1 FROM Users WHERE EmployeeNumber = @EmpNo)
BEGIN
    INSERT INTO Users (EmployeeNumber, FullName, PasswordHash, RoleId, IsActive, CreatedAt, CanSelectOwnRoute)
    VALUES (@EmpNo, @FullName, @PwdHash, @RoleId, 1, SYSUTCDATETIME(), 1);
    PRINT 'SuperAdmin created.';
END
ELSE
    PRINT 'SuperAdmin already exists — skipped.';
