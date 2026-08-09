namespace McvBus.Domain.Enums;

public enum AttendanceStatus : byte
{
    Unknown          = 0,
    Present          = 1,
    Absent           = 2,
    NotifiedAbsence  = 3,
}
