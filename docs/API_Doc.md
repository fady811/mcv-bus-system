# MCV Smart Bus Management System — API Documentation

**Version:** 1.0  
**Base URL:** `http://localhost:5297/api/v1`  
**Swagger UI:** `http://localhost:5297/swagger` *(Development only)*

---

## Table of Contents

1. [Conventions](#conventions)
2. [Authentication](#authentication)
   - [POST /auth/login](#1-post-authlogin)
   - [POST /auth/refresh](#2-post-authrefresh)
   - [POST /auth/logout](#3-post-authlogout)
   - [POST /auth/change-password](#4-post-authchange-password)
   - [GET /auth/me](#5-get-authme)
3. [Users](#users)
   - [GET /users](#6-get-users)
   - [GET /users/{id}](#7-get-usersid)
   - [POST /users](#8-post-users)
   - [PUT /users/{id}](#9-put-usersid)
   - [DELETE /users/{id}](#10-delete-usersid)
   - [PATCH /users/{id}/fcm-token](#11-patch-usersidfcm-token)
   - [GET /users/{id}/routes](#12-get-usersidroutes)
   - [PUT /users/{id}/routes](#13-put-usersidroutes)
4. [Permissions](#permissions)
   - [GET /permissions](#14-get-permissions)
   - [GET /users/{id}/permissions](#15-get-usersidpermissions)
   - [PUT /users/{id}/permissions](#16-put-usersidpermissions)
5. [Stops](#stops)
   - [GET /stops](#17-get-stops)
   - [GET /stops/{id}](#18-get-stopsid)
   - [POST /stops](#19-post-stops)
   - [PUT /stops/{id}](#20-put-stopsid)
   - [DELETE /stops/{id}](#21-delete-stopsid)
6. [Routes](#routes)
   - [GET /routes](#22-get-routes)
   - [GET /routes/{id}](#23-get-routesid)
   - [POST /routes](#24-post-routes)
   - [PUT /routes/{id}](#25-put-routesid)
   - [DELETE /routes/{id}](#26-delete-routesid)
7. [Buses](#buses)
   - [GET /buses](#27-get-buses)
   - [GET /buses/available](#28-get-busesavailable)
   - [GET /buses/{id}](#29-get-busesid)
   - [POST /buses](#30-post-buses)
   - [PUT /buses/{id}](#31-put-busesid)
   - [DELETE /buses/{id}](#32-delete-busesid)
   - [PATCH /buses/{id}/status](#33-patch-busesidstatus)
8. [Trips](#trips)
   - [GET /trips](#34-get-trips)
   - [GET /trips/my](#35-get-tripsmy)
   - [GET /trips/active](#36-get-tripsactive)
   - [GET /trips/stale](#37-get-tripsstale)
   - [GET /trips/{id}](#38-get-tripsid)
   - [POST /trips](#39-post-trips)
   - [POST /trips/bulk](#40-post-tripsbulk)
   - [PUT /trips/{id}](#41-put-tripsid)
   - [DELETE /trips/{id}](#42-delete-tripsid)
   - [POST /trips/{id}/start](#43-post-tripsidstart)
   - [POST /trips/{id}/end](#44-post-tripsidend)
   - [POST /trips/{id}/replace](#45-post-tripsidreplace)
   - [POST /trips/{id}/force-end](#46-post-tripsidforce-end)
   - [POST /trips/{id}/heartbeat](#47-post-tripsidheartbeat)
9. [GPS Locations](#gps-locations)
   - [POST /trips/{id}/locations](#48-post-tripsidlocations)
   - [GET /trips/{id}/locations](#49-get-tripsidlocations)
   - [GET /trips/{id}/location/latest](#50-get-tripsidlocationlatest)
   - [GET /tracking/live](#51-get-trackinglive)
10. [Ratings & Attendance](#ratings--attendance)
    - [POST /trips/{id}/ratings](#52-post-tripsidratings)
    - [GET /trips/{id}/ratings](#53-get-tripsidratings)
    - [GET /trips/{id}/attendance](#54-get-tripsidattendance)
    - [PUT /trips/{id}/attendance](#55-put-tripsidattendance)
    - [GET /drivers/{id}/rating-summary](#56-get-driversidrating-summary)
11. [Incidents](#incidents)
    - [POST /trips/{tripId}/incidents](#57-post-tripstripidincidents)
    - [GET /incidents](#58-get-incidents)
    - [GET /incidents/{id}](#59-get-incidentsid)
    - [POST /incidents/{id}/resolve](#60-post-incidentsidresolve)
12. [Requests](#requests)
    - [POST /requests](#61-post-requests)
    - [GET /requests/my](#62-get-requestsmy)
    - [DELETE /requests/{id}](#63-delete-requestsid)
    - [GET /requests](#64-get-requests)
    - [GET /requests/pending-count](#65-get-requestspending-count)
    - [POST /requests/{id}/approve](#66-post-requestsidapprove)
    - [POST /requests/{id}/reject](#67-post-requestsidreject)
    - [POST /requests/bulk-review](#68-post-requestsbulk-review)
13. [Notifications](#notifications)
    - [GET /notifications](#69-get-notifications)
    - [GET /notifications/unread-count](#70-get-notificationsunread-count)
    - [POST /notifications/{id}/read](#71-post-notificationsidread)
    - [POST /notifications/read-all](#72-post-notificationsread-all)
    - [POST /notifications/broadcast](#73-post-notificationsbroadcast)
14. [Reports](#reports)
    - [GET /reports/punctuality](#74-get-reportspunctuality)
    - [GET /reports/drivers/{id}](#75-get-reportsdriversi)
    - [GET /reports/routes/{id}](#76-get-reportsroutesid)
    - [GET /reports/attendance](#77-get-reportsattendance)
    - [GET /reports/incidents](#78-get-reportsincidents)
15. [Dashboard](#dashboard)
    - [GET /dashboard/summary](#79-get-dashboardsummary)
    - [GET /dashboard/alerts](#80-get-dashboardalerts)
16. [Audit Logs](#audit-logs)
    - [GET /audit-logs](#81-get-audit-logs)
17. [Settings](#settings)
    - [GET /settings](#82-get-settings)
    - [PUT /settings](#83-put-settings)
18. [Health](#health)
    - [GET /health](#84-get-health)
    - [GET /health/jobs](#85-get-healthjobs)
19. [Enums Reference](#enums-reference)
20. [Error Model](#error-model)

---

## Conventions

| Aspect | Rule |
|---|---|
| Base URL | `http://localhost:5297/api/v1` |
| Format | JSON only — `Content-Type: application/json` |
| Casing | `camelCase` in JSON |
| Dates | ISO 8601 with UTC offset — `2026-08-06T06:30:00+03:00` |
| Auth header | `Authorization: Bearer <access_token>` |
| Idempotency | `Idempotency-Key: <uuid>` header on start/end trip |
| Optimistic concurrency | `If-Match: "<rowVersion>"` header on PUT / DELETE trip, PUT user |
| Pagination | `?page=1&pageSize=25` — max 100, default varies per endpoint |

**Paginated list responses** follow this envelope:

```json
{
  "items": [],
  "page": 1,
  "pageSize": 25,
  "totalCount": 342,
  "totalPages": 14
}
```

**Permission keys** referenced in this document:

| Key | Description |
|---|---|
| `ManageUsers` | Create, edit, delete users |
| `ManageRoutes` | Create, edit, delete routes and stops |
| `ManageBuses` | Create, edit, delete buses |
| `ScheduleTrips` | Create, edit, cancel, start, end trips |
| `ViewLiveMap` | View live tracking, active trips, dashboard |
| `HandleIncidents` | View and resolve incidents |
| `ApproveRequests` | View queue, approve/reject employee requests |
| `BroadcastNotify` | Send broadcast notifications |
| `ViewReports` | Access all report endpoints |
| `ViewAuditLogs` | Access audit log endpoint |
| `ManagePermissions` | View and assign admin permissions |

---

## Authentication

### 1. POST /auth/login

**Description:** Authenticates a user with their employee number and password. Returns a short-lived access token (5 minutes) and a long-lived refresh token (30 days).

**Auth:** None (public)  
**Rate limit:** Yes — login endpoint is rate-limited.
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Request Body:**

```json
{
  "employeeNumber": "EMP-00123",
  "password": "ChangeMe@2024",
  "fcmToken": "fcm_device_token_string",
  "deviceInfo": "iPhone 15 / iOS 17"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `employeeNumber` | string | ✅ | Unique employee identifier |
| `password` | string | ✅ | Account password |
| `fcmToken` | string | ❌ | Firebase device token for push notifications |
| `deviceInfo` | string | ❌ | Human-readable device description |

**Example Request:**

```http
POST /api/v1/auth/login
Content-Type: application/json

{
  "employeeNumber": "EMP-00123",
  "password": "ChangeMe@2024",
  "fcmToken": null,
  "deviceInfo": null
}
```

**Example Response — 200 OK:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "d2h5LXNvLXNlcmlvdXM...",
  "expiresIn": 300,
  "user": {
    "userId": 42,
    "fullName": "Fady Botrus",
    "employeeNumber": "EMP-00123",
    "role": "Employee",
    "permissions": [],
    "defaultStopId": 7,
    "canSelectOwnRoute": false
  }
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Login successful |
| `403 Forbidden` | Invalid credentials or account suspended |
| `422 Unprocessable Entity` | Validation error (missing fields) |
| `429 Too Many Requests` | Rate limit exceeded |

---

### 2. POST /auth/refresh

**Description:** Issues a new access token using a valid refresh token. Refresh tokens are rotated on each use.

**Auth:** None (public)
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Request Body:**

```json
{
  "refreshToken": "d2h5LXNvLXNlcmlvdXM..."
}
```

**Example Request:**

```http
POST /api/v1/auth/refresh
Content-Type: application/json

{
  "refreshToken": "d2h5LXNvLXNlcmlvdXM..."
}
```

**Example Response — 200 OK:**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refreshToken": "bmV3UmVmcmVzaFRva2Vu...",
  "expiresIn": 300,
  "user": {
    "userId": 42,
    "fullName": "Fady Botrus",
    "employeeNumber": "EMP-00123",
    "role": "Employee",
    "permissions": [],
    "defaultStopId": 7,
    "canSelectOwnRoute": false
  }
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Token refreshed |
| `401 Unauthorized` | Refresh token expired, revoked, or unknown |

---

### 3. POST /auth/logout

**Description:** Revokes the provided refresh token. The access token remains valid until it expires (≤ 5 minutes).

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Request Body:**

```json
{
  "refreshToken": "d2h5LXNvLXNlcmlvdXM..."
}
```

**Example Request:**

```http
POST /api/v1/auth/logout
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "refreshToken": "d2h5LXNvLXNlcmlvdXM..."
}
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Logout successful |
| `401 Unauthorized` | Missing or invalid access token |

---

### 4. POST /auth/change-password

**Description:** Changes the authenticated user's password.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Request Body:**

```json
{
  "currentPassword": "ChangeMe@2024",
  "newPassword": "Str0ngP@ssword!"
}
```

**Example Request:**

```http
POST /api/v1/auth/change-password
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "currentPassword": "ChangeMe@2024",
  "newPassword": "Str0ngP@ssword!"
}
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Password changed |
| `401 Unauthorized` | Not authenticated |
| `422 Unprocessable Entity` | Current password wrong, or new password fails policy |

---

### 5. GET /auth/me

**Description:** Returns the full profile of the currently authenticated user, including their role and permission list.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/auth/me
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "userId": 42,
  "fullName": "Fady Botrus",
  "employeeNumber": "EMP-00123",
  "role": "Employee",
  "permissions": [],
  "defaultStopId": 7,
  "canSelectOwnRoute": false
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `401 Unauthorized` | Not authenticated |

---

## Users

### 6. GET /users

**Description:** Returns a paginated, filterable list of all users.

**Auth:** Bearer token required  
**Permission:** `ManageUsers`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `search` | string | Filter by name or employee number |
| `role` | string | Filter by role (`Employee`, `Driver`, `Admin`, `SuperAdmin`) |
| `isActive` | bool | Filter by active status |
| `page` | int | Page number (default: 1) |
| `pageSize` | int | Items per page (default: 25, max: 100) |

**Example Request:**

```http
GET /api/v1/users?role=Driver&isActive=true&page=1&pageSize=10
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "userId": 5,
      "employeeNumber": "DRV-00001",
      "fullName": "Mohamed Hassan",
      "phoneNumber": "+20-111-234-5678",
      "role": "Driver",
      "isActive": true,
      "lastLoginAt": "2026-08-05T08:14:00Z"
    }
  ],
  "page": 1,
  "pageSize": 10,
  "totalCount": 3,
  "totalPages": 1
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `401 Unauthorized` | Not authenticated |
| `403 Forbidden` | Missing `ManageUsers` permission |

---

### 7. GET /users/{id}

**Description:** Returns full profile of a single user. Any authenticated user may fetch their own profile; fetching another user's profile requires `ManageUsers`.

**Auth:** Bearer token required  
**Permission:** Self-access always allowed. `ManageUsers` required for other users.
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers` for others; own profile always) ✅ | Driver ✅ (own profile only) | Employee ✅ (own profile only)

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | int | User ID |

**Example Request:**

```http
GET /api/v1/users/42
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "userId": 42,
  "employeeNumber": "EMP-00123",
  "fullName": "Fady Botrus",
  "phoneNumber": "+20-100-000-0000",
  "role": "Employee",
  "permissions": [],
  "defaultStopId": 7,
  "canSelectOwnRoute": false,
  "isActive": true,
  "lastLoginAt": "2026-08-06T07:00:00Z",
  "createdAt": "2026-08-01T10:00:00Z",
  "rowVersion": "AAAAAAAAB9E="
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `403 Forbidden` | Accessing another user without permission |
| `404 Not Found` | User does not exist |

---

### 8. POST /users

**Description:** Creates a new user. Only SuperAdmin may create SuperAdmin accounts.

**Auth:** Bearer token required  
**Permission:** `ManageUsers`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "employeeNumber": "EMP-00999",
  "fullName": "Sara Ahmed",
  "phoneNumber": "+20-111-999-8888",
  "roleName": "Employee",
  "defaultStopId": 3,
  "canSelectOwnRoute": false,
  "initialPassword": "Welcome@2026"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `employeeNumber` | string | ✅ | Must be unique |
| `fullName` | string | ✅ | Display name |
| `phoneNumber` | string | ❌ | Optional contact number |
| `roleName` | string | ✅ | `Employee`, `Driver`, `Admin`, or `SuperAdmin` |
| `defaultStopId` | int | ❌ | Default boarding stop for employees |
| `canSelectOwnRoute` | bool | ✅ | Whether employee can override their assigned route |
| `initialPassword` | string | ✅ | Temporary password; user should change on first login |

**Example Request:**

```http
POST /api/v1/users
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "employeeNumber": "EMP-00999",
  "fullName": "Sara Ahmed",
  "phoneNumber": "+20-111-999-8888",
  "roleName": "Employee",
  "defaultStopId": 3,
  "canSelectOwnRoute": false,
  "initialPassword": "Welcome@2026"
}
```

**Example Response — 201 Created:**

```json
{
  "userId": 99,
  "employeeNumber": "EMP-00999",
  "fullName": "Sara Ahmed",
  "phoneNumber": "+20-111-999-8888",
  "role": "Employee",
  "permissions": [],
  "defaultStopId": 3,
  "canSelectOwnRoute": false,
  "isActive": true,
  "lastLoginAt": null,
  "createdAt": "2026-08-06T10:00:00Z",
  "rowVersion": "AAAAAAAAABI="
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | User created |
| `403 Forbidden` | Non-SuperAdmin attempting to create a SuperAdmin |
| `409 Conflict` | Employee number already exists |
| `422 Unprocessable Entity` | Validation failure |

---

### 9. PUT /users/{id}

**Description:** Fully updates a user record. Requires optimistic concurrency header.

**Auth:** Bearer token required  
**Permission:** `ManageUsers`  
**Headers:** `If-Match: "<rowVersion>"` — required
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | int | User ID |

**Request Body:**

```json
{
  "fullName": "Sara Ahmed Refaei",
  "phoneNumber": "+20-111-999-7777",
  "roleName": "Admin",
  "defaultStopId": null,
  "canSelectOwnRoute": false,
  "isActive": true
}
```

**Example Request:**

```http
PUT /api/v1/users/99
Authorization: Bearer <access_token>
Content-Type: application/json
If-Match: "AAAAAAAAABI="

{
  "fullName": "Sara Ahmed Refaei",
  "phoneNumber": "+20-111-999-7777",
  "roleName": "Admin",
  "defaultStopId": null,
  "canSelectOwnRoute": false,
  "isActive": true
}
```

**Example Response — 200 OK:** *(Updated `UserDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `400 Bad Request` | Missing `If-Match` header |
| `403 Forbidden` | Non-SuperAdmin promoting to SuperAdmin |
| `409 Conflict` | Row version mismatch (concurrent edit) |
| `422 Unprocessable Entity` | Validation failure |

---

### 10. DELETE /users/{id}

**Description:** Soft-deletes a user (sets `DeletedAt`). Deleted users are hidden from all lists but their history is preserved.

**Auth:** Bearer token required  
**Permission:** `ManageUsers`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | int | User ID |

**Example Request:**

```http
DELETE /api/v1/users/99
Authorization: Bearer <access_token>
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Deleted |
| `404 Not Found` | User not found |
| `409 Conflict` | Cannot delete; user has active trips or other dependencies |

---

### 11. PATCH /users/{id}/fcm-token

**Description:** Updates the Firebase Cloud Messaging token for push notifications. A user may only update their **own** FCM token.

**Auth:** Bearer token required  
**Permission:** Self only (no special permission)
**Who can call this:** SuperAdmin ✅ | Admin ✅ (own token only) | Driver ✅ (own token only) | Employee ✅ (own token only)

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | int | Must match the authenticated user's ID |

**Request Body:**

```json
{
  "fcmToken": "new_fcm_device_token_string"
}
```

**Example Request:**

```http
PATCH /api/v1/users/42/fcm-token
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "fcmToken": "new_fcm_device_token_string"
}
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Token updated |
| `403 Forbidden` | Attempting to update another user's token |

---

### 12. GET /users/{id}/routes

**Description:** Returns the list of routes assigned to a user (employees only).

**Auth:** Bearer token required  
**Permission:** `ManageUsers`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
GET /api/v1/users/42/routes
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
[
  { "routeId": 1, "routeName": "Nasr City → MCV", "direction": 1 },
  { "routeId": 2, "routeName": "MCV → Nasr City", "direction": 2 }
]
```

---

### 13. PUT /users/{id}/routes

**Description:** Replaces the complete set of routes assigned to a user.

**Auth:** Bearer token required  
**Permission:** `ManageUsers`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageUsers`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "routeIds": [1, 2]
}
```

**Example Request:**

```http
PUT /api/v1/users/42/routes
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "routeIds": [1, 2]
}
```

**Example Response — 200 OK:** *(Updated route list)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Routes updated |
| `404 Not Found` | User or a route ID not found |

---

## Permissions

### 14. GET /permissions

**Description:** Returns all available permission definitions in the system.

**Auth:** Bearer token required  
**Permission:** `ManagePermissions`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManagePermissions`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
GET /api/v1/permissions
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
[
  { "permissionId": 1, "permissionKey": "ManageUsers", "description": "Create, edit, and delete users" },
  { "permissionId": 2, "permissionKey": "ManageRoutes", "description": "Create, edit, and delete routes and stops" }
]
```

---

### 15. GET /users/{id}/permissions

**Description:** Returns the permissions currently assigned to an Admin user.

**Auth:** Bearer token required  
**Permission:** `ManagePermissions`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManagePermissions`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
GET /api/v1/users/10/permissions
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "userId": 10,
  "permissionKeys": ["ManageUsers", "ViewReports", "ApproveRequests"]
}
```

---

### 16. PUT /users/{id}/permissions

**Description:** Replaces the complete permission set for an Admin user. SuperAdmin only.

**Auth:** Bearer token required  
**Role:** `SuperAdmin`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "permissionKeys": ["ManageUsers", "ViewReports", "ScheduleTrips"]
}
```

**Example Request:**

```http
PUT /api/v1/users/10/permissions
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "permissionKeys": ["ManageUsers", "ViewReports", "ScheduleTrips"]
}
```

**Example Response — 200 OK:** *(Updated permissions object)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `400 Bad Request` | Unknown permission key in the list |
| `404 Not Found` | User not found |

---

## Stops

### 17. GET /stops

**Description:** Returns a list of all bus stops. Available to all authenticated users.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `search` | string | Filter by stop name |
| `page` | int | Page number |
| `pageSize` | int | Items per page |

**Example Request:**

```http
GET /api/v1/stops?search=Nasr
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "stopId": 2,
      "stopName": "Nasr City Square",
      "latitude": 30.0500,
      "longitude": 31.3400,
      "geofenceRadius": 500
    }
  ],
  "page": 1,
  "pageSize": 25,
  "totalCount": 1,
  "totalPages": 1
}
```

---

### 18. GET /stops/{id}

**Description:** Returns a single stop by ID.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/stops/2
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "stopId": 2,
  "stopName": "Nasr City Square",
  "latitude": 30.0500,
  "longitude": 31.3400,
  "geofenceRadius": 500
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Stop not found |

---

### 19. POST /stops

**Description:** Creates a new bus stop.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "stopName": "Heliopolis Club",
  "latitude": 30.0870,
  "longitude": 31.3400,
  "geofenceRadius": 500
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `stopName` | string | ✅ | Unique name for the stop |
| `latitude` | decimal | ✅ | WGS84 latitude |
| `longitude` | decimal | ✅ | WGS84 longitude |
| `geofenceRadius` | int | ✅ | Arrival trigger radius in metres |

**Example Request:**

```http
POST /api/v1/stops
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "stopName": "Heliopolis Club",
  "latitude": 30.0870,
  "longitude": 31.3400,
  "geofenceRadius": 500
}
```

**Example Response — 201 Created:**

```json
{
  "stopId": 5,
  "stopName": "Heliopolis Club",
  "latitude": 30.0870,
  "longitude": 31.3400,
  "geofenceRadius": 500
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Stop created |
| `422 Unprocessable Entity` | Validation failure |

---

### 20. PUT /stops/{id}

**Description:** Fully updates a bus stop.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Request Body:** Same shape as `POST /stops`.

**Example Request:**

```http
PUT /api/v1/stops/5
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "stopName": "Heliopolis Club (Updated)",
  "latitude": 30.0872,
  "longitude": 31.3405,
  "geofenceRadius": 600
}
```

**Example Response — 200 OK:** *(Updated `StopDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `404 Not Found` | Stop not found |
| `422 Unprocessable Entity` | Validation failure |

---

### 21. DELETE /stops/{id}

**Description:** Soft-deletes a stop. Fails if the stop is referenced by an active route.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
DELETE /api/v1/stops/5
Authorization: Bearer <access_token>
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Deleted |
| `404 Not Found` | Stop not found |
| `409 Conflict` | Stop is in use by an active route |

---

## Routes

### 22. GET /routes

**Description:** Returns a paginated list of routes. Available to all authenticated users.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `search` | string | Filter by route name |
| `direction` | byte | `1` = inbound (to MCV), `2` = outbound (from MCV) |
| `isActive` | bool | Filter by active status |

**Example Request:**

```http
GET /api/v1/routes?direction=1&isActive=true
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    { "routeId": 1, "routeName": "Nasr City → MCV", "direction": 1, "isActive": true }
  ],
  "page": 1,
  "pageSize": 25,
  "totalCount": 1,
  "totalPages": 1
}
```

---

### 23. GET /routes/{id}

**Description:** Returns a route with its full ordered stop list and scheduled times.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/routes/1
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "routeId": 1,
  "routeName": "Nasr City → MCV",
  "direction": 1,
  "isActive": true,
  "stops": [
    { "routeStopId": 10, "stopId": 2, "stopName": "Nasr City Square", "stopOrder": 1, "scheduledTime": "07:00" },
    { "routeStopId": 11, "stopId": 3, "stopName": "Heliopolis Club", "stopOrder": 2, "scheduledTime": "07:15" },
    { "routeStopId": 12, "stopId": 1, "stopName": "MCV Main Gate", "stopOrder": 3, "scheduledTime": "07:45" }
  ]
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Route not found |

---

### 24. POST /routes

**Description:** Creates a new route with its ordered stop sequence.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "routeName": "Nasr City → MCV",
  "direction": 1,
  "isActive": true,
  "stops": [
    { "stopId": 2, "stopOrder": 1, "scheduledTime": "07:00" },
    { "stopId": 3, "stopOrder": 2, "scheduledTime": "07:15" },
    { "stopId": 1, "stopOrder": 3, "scheduledTime": "07:45" }
  ]
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `routeName` | string | ✅ | Display name |
| `direction` | byte | ✅ | `1` = inbound, `2` = outbound |
| `isActive` | bool | ✅ | Whether route is currently in service |
| `stops` | array | ✅ | Ordered list of stop items |
| `stops[].stopId` | int | ✅ | Existing stop ID |
| `stops[].stopOrder` | int | ✅ | 1-based position in sequence |
| `stops[].scheduledTime` | string | ✅ | `"HH:mm"` format |

**Example Response — 201 Created:** *(Full `RouteDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Route created |
| `422 Unprocessable Entity` | Validation failure (duplicate stop, bad time, etc.) |

---

### 25. PUT /routes/{id}

**Description:** Fully replaces a route definition including its stops. Fails if the route has active trips.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Request Body:** Same shape as `POST /routes`.

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `404 Not Found` | Route not found |
| `409 Conflict` | Route has active trips |
| `422 Unprocessable Entity` | Validation failure |

---

### 26. DELETE /routes/{id}

**Description:** Soft-deletes a route. Fails if the route has active or scheduled trips.

**Auth:** Bearer token required  
**Permission:** `ManageRoutes`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageRoutes`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
DELETE /api/v1/routes/1
Authorization: Bearer <access_token>
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Deleted |
| `404 Not Found` | Route not found |
| `409 Conflict` | Route has active/scheduled trips |

---

## Buses

### 27. GET /buses

**Description:** Returns a paginated list of buses.

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `status` | string | Filter: `Available`, `OnTrip`, `Maintenance`, `OutOfService` |
| `isBackup` | bool | Filter backup vs. regular fleet |
| `search` | string | Filter by plate number |

**Example Request:**

```http
GET /api/v1/buses?status=Available
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "busId": 1,
      "plateNumber": "ABC-1234",
      "capacity": 35,
      "isBackup": false,
      "status": "Available",
      "createdAt": "2026-08-01T00:00:00Z"
    }
  ],
  "page": 1,
  "pageSize": 25,
  "totalCount": 1,
  "totalPages": 1
}
```

---

### 28. GET /buses/available

**Description:** Returns buses with no conflicting trip at the specified time. Used when scheduling a trip.

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `at` | DateTimeOffset | ✅ | Proposed trip start time |
| `isBackup` | bool | ❌ | Filter backup vs. regular |

**Example Request:**

```http
GET /api/v1/buses/available?at=2026-08-07T07:00:00%2B03:00
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:** *(Array of `BusDto`)*

---

### 29. GET /buses/{id}

**Description:** Returns details for a single bus.

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Bus not found |

---

### 30. POST /buses

**Description:** Registers a new bus in the fleet.

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "plateNumber": "XYZ-9988",
  "capacity": 40,
  "isBackup": false,
  "status": "Available"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `plateNumber` | string | ✅ | Must be unique |
| `capacity` | int | ✅ | Passenger seat count |
| `isBackup` | bool | ✅ | Backup bus flag |
| `status` | string | ✅ | `Available`, `OnTrip`, `Maintenance`, or `OutOfService` |

**Example Response — 201 Created:**

```json
{
  "busId": 3,
  "plateNumber": "XYZ-9988",
  "capacity": 40,
  "isBackup": false,
  "status": "Available",
  "createdAt": "2026-08-06T10:00:00Z"
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Bus created |
| `409 Conflict` | Plate number already exists |
| `422 Unprocessable Entity` | Validation failure |

---

### 31. PUT /buses/{id}

**Description:** Fully updates bus details.

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Request Body:** Same shape as `POST /buses`.

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `404 Not Found` | Bus not found |
| `409 Conflict` | Plate number conflict |

---

### 32. DELETE /buses/{id}

**Description:** Soft-deletes a bus from the fleet. Fails if the bus has active trips.

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Deleted |
| `404 Not Found` | Bus not found |
| `409 Conflict` | Bus is on an active trip |

---

### 33. PATCH /buses/{id}/status

**Description:** Changes only the operational status of a bus (e.g., put into maintenance).

**Auth:** Bearer token required  
**Permission:** `ManageBuses`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ManageBuses`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "status": "Maintenance",
  "note": "Scheduled service — engine oil change"
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `status` | string | ✅ | `Available`, `OnTrip`, `Maintenance`, or `OutOfService` |
| `note` | string | ❌ | Reason / notes |

**Example Request:**

```http
PATCH /api/v1/buses/3/status
Authorization: Bearer <access_token>
Content-Type: application/json

{
  "status": "Maintenance",
  "note": "Scheduled service"
}
```

**Example Response — 200 OK:** *(Updated `BusDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Status updated |
| `404 Not Found` | Bus not found |

---

## Trips

### 34. GET /trips

**Description:** Returns a paginated list of trips with filtering options. Used by the admin map/schedule view.

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `date` | DateOnly | Filter by a single date |
| `from` | DateOnly | Date range start |
| `to` | DateOnly | Date range end |
| `routeId` | int | Filter by route |
| `driverId` | int | Filter by driver |
| `busId` | int | Filter by bus |
| `status` | string | `Scheduled`, `InProgress`, `Completed`, `Cancelled`, `Stale` |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 20 |

**Example Request:**

```http
GET /api/v1/trips?date=2026-08-07&status=Scheduled
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "tripId": 101,
      "routeId": 1,
      "routeName": "Nasr City → MCV",
      "busId": 1,
      "busPlate": "ABC-1234",
      "driverId": 5,
      "driverName": "Mohamed Hassan",
      "tripDate": "2026-08-07",
      "scheduledStart": "2026-08-07T07:00:00+03:00",
      "actualStart": null,
      "actualEnd": null,
      "status": "Scheduled"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 1,
  "totalPages": 1
}
```

---

### 35. GET /trips/my

**Description:** Returns trips assigned to the authenticated driver within the requested date range.

**Auth:** Bearer token required  
**Role:** `Driver`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ✅ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `from` | DateOnly | Start date (default: today) |
| `to` | DateOnly | End date (default: today + 6 days) |

**Example Request:**

```http
GET /api/v1/trips/my?from=2026-08-07&to=2026-08-13
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:** *(Array of `TripSummaryDto`)*

---

### 36. GET /trips/active

**Description:** Returns the currently in-progress trip relevant to the authenticated user (employee's assigned bus trip).

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/trips/active
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "tripId": 101,
  "busPlate": "ABC-1234",
  "driverName": "Mohamed Hassan",
  "status": "InProgress",
  "scheduledStart": "2026-08-07T07:00:00+03:00"
}
```

---

### 37. GET /trips/stale

**Description:** Returns all trips currently in `Stale` status (GPS signal lost for longer than the configured threshold).

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:** *(Array of `TripSummaryDto`)*

---

### 38. GET /trips/{id}

**Description:** Returns full details for a single trip.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/trips/101
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "tripId": 101,
  "routeId": 1,
  "routeName": "Nasr City → MCV",
  "busId": 1,
  "busPlate": "ABC-1234",
  "driverId": 5,
  "driverName": "Mohamed Hassan",
  "tripDate": "2026-08-07",
  "scheduledStart": "2026-08-07T07:00:00+03:00",
  "actualStart": null,
  "actualEnd": null,
  "status": "Scheduled",
  "replacedTripId": null,
  "rowVersion": "AAAAAAAAB9E="
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Trip not found |

---

### 39. POST /trips

**Description:** Schedules a single trip. Validates that the bus and driver are not double-booked.

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "routeId": 1,
  "busId": 1,
  "driverId": 5,
  "tripDate": "2026-08-07",
  "scheduledStart": "2026-08-07T07:00:00+03:00"
}
```

**Example Response — 201 Created:** *(Full `TripDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Trip created |
| `409 Conflict` | Bus or driver already booked at this time |
| `422 Unprocessable Entity` | Validation failure |

---

### 40. POST /trips/bulk

**Description:** Creates a recurring trip schedule over a date range on selected weekdays.

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "routeId": 1,
  "busId": 1,
  "driverId": 5,
  "startDate": "2026-08-10",
  "endDate": "2026-08-31",
  "daysOfWeek": [1, 2, 3, 4, 0],
  "departureTime": "07:00",
  "skipDates": ["2026-08-18"]
}
```

| Field | Type | Description |
|---|---|---|
| `daysOfWeek` | int[] | 0 = Sunday, 1 = Monday, …, 6 = Saturday |
| `departureTime` | string | `"HH:mm"` format |
| `skipDates` | DateOnly[] | Specific dates to exclude |

**Example Response — 201 Created:**

```json
{
  "created": 17,
  "skipped": [
    { "date": "2026-08-18", "reason": "SkipDate" }
  ]
}
```

---

### 41. PUT /trips/{id}

**Description:** Updates a scheduled trip's details. Requires optimistic concurrency header. Trip must be in `Scheduled` status.

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`  
**Headers:** `If-Match: "<rowVersion>"` — required
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "routeId": 1,
  "busId": 2,
  "driverId": 5,
  "tripDate": "2026-08-07",
  "scheduledStart": "2026-08-07T07:30:00+03:00"
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Updated |
| `400 Bad Request` | Missing or invalid `If-Match` header |
| `404 Not Found` | Trip not found |
| `409 Conflict` | Row version mismatch or scheduling conflict |

---

### 42. DELETE /trips/{id}

**Description:** Cancels a trip. Trip must be in `Scheduled` status. Requires optimistic concurrency header.

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`  
**Headers:** `If-Match: "<rowVersion>"` — required
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Cancelled |
| `400 Bad Request` | Missing or invalid `If-Match` header |
| `404 Not Found` | Trip not found |
| `409 Conflict` | Trip is already started or completed |

---

### 43. POST /trips/{id}/start

**Description:** Marks a trip as `InProgress`. Can be called by the assigned driver or by an admin with `ScheduleTrips`. Early departure is legal (all passengers boarded).

**Auth:** Bearer token required  
**Role/Permission:** Assigned `Driver` OR `ScheduleTrips` permission  
**Headers:** `Idempotency-Key: <uuid>` — recommended
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ✅ (assigned driver only) | Employee ❌

**Request Body:**

```json
{
  "latitude": 30.0500,
  "longitude": 31.3400,
  "startedAt": "2026-08-07T06:55:00+03:00"
}
```

**Example Response — 200 OK:**

```json
{
  "tripId": 101,
  "status": "InProgress",
  "actualStart": "2026-08-07T06:55:00+03:00",
  "delayMinutes": -5,
  "hubGroup": "trip-101",
  "stops": [
    { "stopId": 2, "stopOrder": 1, "latitude": 30.0500, "longitude": 31.3400, "geofenceRadius": 500 },
    { "stopId": 1, "stopOrder": 2, "latitude": 30.1234, "longitude": 31.5678, "geofenceRadius": 500 }
  ]
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Trip started |
| `403 Forbidden` | Caller is not the assigned driver and lacks `ScheduleTrips` |
| `409 Conflict` | Trip already started or cancelled |

---

### 44. POST /trips/{id}/end

**Description:** Marks a trip as `Completed`.

**Auth:** Bearer token required  
**Role/Permission:** Assigned `Driver` OR `ScheduleTrips` permission
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ✅ (assigned driver only) | Employee ❌

**Request Body:**

```json
{
  "latitude": 30.1234,
  "longitude": 31.5678,
  "endedAt": "2026-08-07T08:10:00+03:00"
}
```

**Example Response — 200 OK:** *(Updated `TripDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Trip ended |
| `403 Forbidden` | Not the assigned driver and lacks `ScheduleTrips` |
| `409 Conflict` | Trip not in `InProgress` status |

---

### 45. POST /trips/{id}/replace

**Description:** Creates a replacement trip when the current one must be abandoned mid-journey (e.g., bus breakdown). Links the new trip to the original.

**Auth:** Bearer token required  
**Permission:** `HandleIncidents`
**Who can call this:** SuperAdmin ✅ | Admin (needs `HandleIncidents`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "busId": 2,
  "driverId": 7,
  "reason": "Bus breakdown on Route 1",
  "incidentId": 15
}
```

**Example Response — 201 Created:** *(New `TripDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Replacement trip created |
| `404 Not Found` | Original trip not found |
| `409 Conflict` | Original trip is not in a replaceable state |

---

### 46. POST /trips/{id}/force-end

**Description:** Admin override to end a trip that the driver cannot properly close (e.g., connectivity loss).

**Auth:** Bearer token required  
**Permission:** `ScheduleTrips`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "reason": "Driver lost connection; trip force-closed by admin",
  "actualEnd": "2026-08-07T08:15:00+03:00"
}
```

**Example Response — 200 OK:** *(Updated `TripDetailDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Trip force-ended |
| `404 Not Found` | Trip not found |
| `409 Conflict` | Trip is not in `InProgress` or `Stale` status |

---

### 47. POST /trips/{id}/heartbeat

**Description:** Driver app sends this ping periodically to keep the trip's heartbeat healthy. If a trip transitions to `Stale` and a heartbeat arrives, it is automatically recovered to `Healthy`.

**Auth:** Bearer token required  
**Role:** `Driver`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ✅ (own trip only) | Employee ❌

**Request Body:** None

**Example Request:**

```http
POST /api/v1/trips/101/heartbeat
Authorization: Bearer <access_token>
```

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Heartbeat recorded |
| `404 Not Found` | Trip not found |

---

## GPS Locations

### 48. POST /trips/{id}/locations

**Description:** Ingests a batch of GPS points from the driver's device. Points with `accuracyMeters > 100` are stored but excluded from geofence and ETA evaluation. Duplicate points (same `clientPointId`) are silently ignored. Returns geofence events triggered by the batch.

**Auth:** Bearer token required  
**Note:** Only the assigned driver's device should call this. Rate-limited.
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ✅ (assigned driver only) | Employee ❌

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | int | Trip ID |

**Request Body:**

```json
{
  "points": [
    {
      "clientPointId": "uuid-abc-001",
      "latitude": 30.0520,
      "longitude": 31.3415,
      "speed": 45.5,
      "heading": 270.0,
      "accuracyMeters": 12.0,
      "batteryLevel": 82,
      "recordedAt": "2026-08-07T07:02:30+03:00"
    }
  ]
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `clientPointId` | string | ✅ | Client-generated unique ID for deduplication |
| `latitude` | decimal | ✅ | WGS84 latitude |
| `longitude` | decimal | ✅ | WGS84 longitude |
| `speed` | decimal | ❌ | Speed in km/h |
| `heading` | decimal | ❌ | Direction in degrees (0–360) |
| `accuracyMeters` | decimal | ❌ | GPS accuracy; points > 100 m are excluded from geofence |
| `batteryLevel` | byte | ❌ | 0–100 |
| `recordedAt` | DateTime | ✅ | UTC timestamp when point was captured |

**Example Response — 202 Accepted:**

```json
{
  "accepted": 1,
  "duplicates": 0,
  "rejected": 0,
  "geofenceEvents": [
    { "stopId": 2, "event": "Enter", "at": "2026-08-07T07:02:30+03:00" }
  ]
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `202 Accepted` | Batch processed |
| `403 Forbidden` | Caller is not the assigned driver |
| `409 Conflict` | Trip is not in `InProgress` status |

---

### 49. GET /trips/{id}/locations

**Description:** Returns the stored GPS trail for a trip, optionally filtered by time range. Supports Douglas-Peucker simplification.

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `from` | DateTime | Start of time window |
| `to` | DateTime | End of time window |
| `simplify` | bool | Apply Douglas-Peucker simplification (default: false) |

**Example Request:**

```http
GET /api/v1/trips/101/locations?simplify=true
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
[
  {
    "locationId": 5001,
    "clientPointId": "uuid-abc-001",
    "latitude": 30.0520,
    "longitude": 31.3415,
    "speed": 45.5,
    "heading": 270.0,
    "accuracyMeters": 12.0,
    "batteryLevel": 82,
    "recordedAt": "2026-08-07T07:02:30+03:00"
  }
]
```

---

### 50. GET /trips/{id}/location/latest

**Description:** Returns the single most recent GPS point for a trip. Available to any authenticated user (used by employee mobile app to see the bus position).

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Request:**

```http
GET /api/v1/trips/101/location/latest
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:** *(Single `TripLocationDto` or `null` if no points yet)*

---

### 51. GET /tracking/live

**Description:** Returns a snapshot of all currently in-progress trips with their latest position. Used to populate the live map on the admin dashboard.

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
GET /api/v1/tracking/live
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
[
  {
    "tripId": 101,
    "routeId": 1,
    "routeName": "Nasr City → MCV",
    "busPlate": "ABC-1234",
    "driverName": "Mohamed Hassan",
    "delayMinutes": 5,
    "latestPosition": {
      "locationId": 5100,
      "clientPointId": "uuid-abc-100",
      "latitude": 30.0880,
      "longitude": 31.3500,
      "speed": 60.0,
      "heading": 45.0,
      "accuracyMeters": 8.5,
      "batteryLevel": 74,
      "recordedAt": "2026-08-07T07:30:00+03:00"
    }
  }
]
```

---

## Ratings & Attendance

### 52. POST /trips/{id}/ratings

**Description:** Employee submits a rating for a completed trip. One rating per employee per trip.

**Auth:** Bearer token required  
**Role:** `Employee`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ✅

**Request Body:**

```json
{
  "tripRating": 4,
  "driverRating": 5,
  "comment": "Smooth ride, on time."
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `tripRating` | byte | ✅ | 1–5 star rating for the trip |
| `driverRating` | byte | ✅ | 1–5 star rating for the driver |
| `comment` | string | ❌ | Optional free-text comment |

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Rating submitted |
| `400 Bad Request` | Rating window has closed |
| `404 Not Found` | Trip not found |
| `409 Conflict` | Employee has already rated this trip |

---

### 53. GET /trips/{id}/ratings

**Description:** Returns all ratings submitted for a trip, with average scores.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{
  "averageTripRating": 4.2,
  "averageDriverRating": 4.6,
  "totalRatings": 15,
  "comments": [
    {
      "userId": 42,
      "tripRating": 4,
      "driverRating": 5,
      "comment": "Smooth ride, on time.",
      "createdAt": "2026-08-07T09:00:00Z"
    }
  ]
}
```

---

### 54. GET /trips/{id}/attendance

**Description:** Returns the attendance record for all passengers on a trip.

**Auth:** Bearer token required  
**Role/Permission:** `Driver` (own trips) OR `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ✅ (own trips) | Employee ❌

**Example Response — 200 OK:**

```json
[
  { "userId": 42, "userName": "Fady Botrus", "status": "Present" },
  { "userId": 43, "userName": "Sara Ahmed", "status": "Absent" }
]
```

---

### 55. PUT /trips/{id}/attendance

**Description:** Updates attendance records for a trip. Driver marks who boarded.

**Auth:** Bearer token required  
**Role/Permission:** `Driver` OR `ScheduleTrips`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ScheduleTrips`) ✅ | Driver ✅ (own trips) | Employee ❌

**Request Body:**

```json
{
  "records": [
    { "userId": 42, "status": "Present" },
    { "userId": 43, "status": "NotifiedAbsence" }
  ]
}
```

`status` values: `Unknown` (0), `Present` (1), `Absent` (2), `NotifiedAbsence` (3)

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Updated |
| `400 Bad Request` | Invalid user IDs or status values |
| `403 Forbidden` | Caller is not the driver and lacks `ScheduleTrips` |
| `404 Not Found` | Trip not found |

---

### 56. GET /drivers/{id}/rating-summary

**Description:** Returns aggregated rating statistics for a driver over an optional date range.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `from` | DateOnly | Start date |
| `to` | DateOnly | End date |

**Example Request:**

```http
GET /api/v1/drivers/5/rating-summary?from=2026-08-01&to=2026-08-31
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "averageDriverRating": 4.7,
  "totalRatings": 42,
  "distribution": {
    "1": 0,
    "2": 1,
    "3": 2,
    "4": 10,
    "5": 29
  }
}
```

---

## Incidents

### 57. POST /trips/{tripId}/incidents

**Description:** Driver reports an incident (breakdown, accident, traffic, etc.) on their own in-progress trip.

**Auth:** Bearer token required  
**Role:** `Driver`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ✅ (own trip only) | Employee ❌

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `tripId` | int | The trip the incident belongs to |

**Request Body:**

```json
{
  "incidentType": "Breakdown",
  "severity": 3,
  "description": "Engine overheating — pulled over at km 12.",
  "latitude": 30.0750,
  "longitude": 31.4100
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `incidentType` | string | ✅ | `Breakdown`, `Accident`, `Traffic`, `Other` |
| `severity` | byte | ✅ | 1 (low) to 5 (critical) |
| `description` | string | ❌ | Free-text detail |
| `latitude` | decimal | ❌ | Incident location |
| `longitude` | decimal | ❌ | Incident location |

**Example Response — 201 Created:**

```json
{
  "incidentId": 15,
  "tripId": 101,
  "driverId": 5,
  "driverName": "Mohamed Hassan",
  "incidentType": "Breakdown",
  "severity": 3,
  "description": "Engine overheating — pulled over at km 12.",
  "latitude": 30.0750,
  "longitude": 31.4100,
  "reportedAt": "2026-08-07T07:45:00Z",
  "isResolved": false,
  "resolvedBy": null,
  "resolvedByName": null,
  "resolvedAt": null,
  "resolutionNotes": null
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Incident reported |
| `403 Forbidden` | Not the assigned driver of this trip |
| `404 Not Found` | Trip not found |
| `409 Conflict` | An identical open incident already exists on this trip |
| `422 Unprocessable Entity` | Validation failure |

---

### 58. GET /incidents

**Description:** Returns a filtered, paginated list of all incidents.

**Auth:** Bearer token required  
**Permission:** `HandleIncidents`
**Who can call this:** SuperAdmin ✅ | Admin (needs `HandleIncidents`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `isResolved` | bool | Filter open vs. resolved |
| `severity` | byte | Filter by severity level (1–5) |
| `from` | DateOnly | Date range start |
| `to` | DateOnly | Date range end |
| `routeId` | int | Filter by route |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 20 |

**Example Request:**

```http
GET /api/v1/incidents?isResolved=false&severity=3
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:** *(Paginated list of `IncidentSummaryDto`)*

---

### 59. GET /incidents/{id}

**Description:** Returns full detail for a single incident, including the associated trip and route.

**Auth:** Bearer token required  
**Permission:** `HandleIncidents`
**Who can call this:** SuperAdmin ✅ | Admin (needs `HandleIncidents`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{
  "incidentId": 15,
  "tripId": 101,
  "busPlate": "ABC-1234",
  "routeId": 1,
  "routeName": "Nasr City → MCV",
  "driverId": 5,
  "driverName": "Mohamed Hassan",
  "incidentType": "Breakdown",
  "severity": 3,
  "description": "Engine overheating — pulled over at km 12.",
  "latitude": 30.0750,
  "longitude": 31.4100,
  "reportedAt": "2026-08-07T07:45:00Z",
  "isResolved": false,
  "resolvedBy": null,
  "resolvedByName": null,
  "resolvedAt": null,
  "resolutionNotes": null
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Incident not found |

---

### 60. POST /incidents/{id}/resolve

**Description:** Marks an incident as resolved with resolution notes.

**Auth:** Bearer token required  
**Permission:** `HandleIncidents`
**Who can call this:** SuperAdmin ✅ | Admin (needs `HandleIncidents`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "resolutionNotes": "Replacement bus dispatched. All passengers transferred. Original bus towed."
}
```

**Example Response — 200 OK:** *(Updated `IncidentDetailDto` with `isResolved: true`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Resolved |
| `404 Not Found` | Incident not found |
| `409 Conflict` | Incident is already resolved |
| `422 Unprocessable Entity` | Resolution notes missing or too short |

---

## Requests

### 61. POST /requests

**Description:** Employee submits a request (route change, absence, late arrival, or temporary stop change).

**Auth:** Bearer token required  
**Role:** `Employee`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ✅

**Request Body:**

```json
{
  "requestType": "Absence",
  "targetDate": "2026-08-10",
  "reason": "Medical appointment",
  "absenceReason": "Sick",
  "requestedRouteId": null,
  "requestedStopId": null,
  "expectedArrivalTime": null,
  "targetStopId": null
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `requestType` | string | ✅ | `RouteChange`, `Absence`, `LateArrival`, `TemporaryStopChange` |
| `targetDate` | DateOnly | ✅ | Effective date of the request |
| `reason` | string | ❌ | General reason text |
| `requestedRouteId` | int | Conditional | Required for `RouteChange` |
| `requestedStopId` | int | Conditional | Required for `RouteChange` and `TemporaryStopChange` |
| `absenceReason` | string | Conditional | Required for `Absence`: `Sick`, `Personal`, `Other` |
| `expectedArrivalTime` | TimeOnly | Conditional | Required for `LateArrival` (e.g. `"08:30:00"`) |
| `targetStopId` | int | Conditional | Required for `TemporaryStopChange` |

**Example Response — 201 Created:** *(Full `RequestDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `201 Created` | Request submitted |
| `409 Conflict` | Duplicate active request for the same date and type |
| `422 Unprocessable Entity` | Validation failure |

---

### 62. GET /requests/my

**Description:** Employee retrieves their own request history.

**Auth:** Bearer token required  
**Role:** `Employee`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ✅

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `status` | string | `Pending`, `Approved`, `Rejected`, `Cancelled` |
| `from` | DateOnly | Start date |
| `to` | DateOnly | End date |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 20 |

**Example Response — 200 OK:** *(Paginated list of `RequestDto`)*

---

### 63. DELETE /requests/{id}

**Description:** Employee withdraws their own pending request. Only `Pending` requests may be withdrawn.

**Auth:** Bearer token required  
**Role:** `Employee`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ✅ (own requests only)

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Withdrawn |
| `403 Forbidden` | Request belongs to another employee |
| `404 Not Found` | Request not found |
| `409 Conflict` | Request is not in `Pending` status |

---

### 64. GET /requests

**Description:** Returns the admin queue of all requests, oldest pending first.

**Auth:** Bearer token required  
**Permission:** `ApproveRequests`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ApproveRequests`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `status` | string | Filter by status |
| `requestType` | string | Filter by type |
| `routeId` | int | Filter by affected route |
| `date` | DateOnly | Filter by target date |
| `search` | string | Filter by employee name |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 20 |

**Example Response — 200 OK:** *(Paginated list of `RequestDto`)*

---

### 65. GET /requests/pending-count

**Description:** Returns the count of pending requests. Used for the notification badge on the admin dashboard.

**Auth:** Bearer token required  
**Permission:** `ApproveRequests`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ApproveRequests`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{ "count": 7 }
```

---

### 66. POST /requests/{id}/approve

**Description:** Admin approves a pending request.

**Auth:** Bearer token required  
**Permission:** `ApproveRequests`  
**Headers:** `If-Match: "<rowVersion>"` — optional but recommended
**Who can call this:** SuperAdmin ✅ | Admin (needs `ApproveRequests`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "adminNote": "Approved. Please coordinate with the route supervisor."
}
```

**Example Response — 200 OK:** *(Updated `RequestDto` with `status: "Approved"`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Approved |
| `404 Not Found` | Request not found |
| `409 Conflict` | Already reviewed or row version mismatch |

---

### 67. POST /requests/{id}/reject

**Description:** Admin rejects a pending request with a mandatory note.

**Auth:** Bearer token required  
**Permission:** `ApproveRequests`  
**Headers:** `If-Match: "<rowVersion>"` — optional but recommended
**Who can call this:** SuperAdmin ✅ | Admin (needs `ApproveRequests`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "adminNote": "Cannot approve — insufficient notice period required."
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Rejected |
| `404 Not Found` | Request not found |
| `409 Conflict` | Already reviewed |
| `422 Unprocessable Entity` | Admin note is required for rejections |

---

### 68. POST /requests/bulk-review

**Description:** Approves or rejects multiple requests in a single call. Returns per-item results. If any item fails, the response is `207 Multi-Status`.

**Auth:** Bearer token required  
**Permission:** `ApproveRequests`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ApproveRequests`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "requestIds": [10, 11, 12],
  "decision": "Approve",
  "adminNote": "Batch approved for the week of Aug 10."
}
```

| Field | Type | Description |
|---|---|---|
| `requestIds` | int[] | IDs to review |
| `decision` | string | `Approve` or `Reject` |
| `adminNote` | string | Applies to all items |

**Example Response — 200 OK / 207 Multi-Status:**

```json
{
  "items": [
    { "requestId": 10, "success": true, "error": null },
    { "requestId": 11, "success": true, "error": null },
    { "requestId": 12, "success": false, "error": "Already reviewed" }
  ]
}
```

---

## Notifications

### 69. GET /notifications

**Description:** Returns the authenticated user's notification inbox.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `isRead` | bool | Filter unread (`false`) or read (`true`) |
| `type` | string | Filter by type: `Arrival`, `Delay`, `Incident`, `Approval`, `Reminder`, `Broadcast` |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 20 |

**Example Request:**

```http
GET /api/v1/notifications?isRead=false
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "notificationId": 8001,
      "notificationType": "Delay",
      "title": "Bus Delayed",
      "body": "Your bus on Route Nasr City → MCV is 8 minutes late.",
      "relatedEntityType": "Trip",
      "relatedEntityId": 101,
      "isRead": false,
      "createdAt": "2026-08-07T07:10:00Z"
    }
  ],
  "page": 1,
  "pageSize": 20,
  "totalCount": 3,
  "totalPages": 1
}
```

---

### 70. GET /notifications/unread-count

**Description:** Returns the count of unread notifications for the authenticated user.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Response — 200 OK:**

```json
{ "count": 3 }
```

---

### 71. POST /notifications/{id}/read

**Description:** Marks a single notification as read.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Path Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `id` | long | Notification ID |

**Example Response — 204 No Content**

**Status Codes:**

| Code | Meaning |
|---|---|
| `204 No Content` | Marked as read |
| `404 Not Found` | Notification not found or does not belong to user |

---

### 72. POST /notifications/read-all

**Description:** Marks all notifications for the authenticated user as read.

**Auth:** Bearer token required
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Response — 204 No Content**

---

### 73. POST /notifications/broadcast

**Description:** Sends a push notification and in-app message to a target audience.

**Auth:** Bearer token required  
**Permission:** `BroadcastNotify`  
**Rate limit:** Yes
**Who can call this:** SuperAdmin ✅ | Admin (needs `BroadcastNotify`) ✅ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "title": "Service Update",
  "body": "Route 1 (Nasr City) will depart 30 minutes late today due to traffic.",
  "targetType": "Route",
  "targetId": 1
}
```

| Field | Type | Description |
|---|---|---|
| `title` | string | Notification title |
| `body` | string | Notification body |
| `targetType` | string | `All`, `Route`, `User` |
| `targetId` | int? | Required when `targetType` is `Route` or `User` |

**Example Response — 200 OK:**

```json
{ "recipientCount": 23 }
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Broadcast sent |
| `422 Unprocessable Entity` | Validation failure |
| `429 Too Many Requests` | Rate limit exceeded |

---

## Reports

> All report endpoints accept an optional `?format=csv` query parameter to receive the data as a downloadable CSV file.

### 74. GET /reports/punctuality

**Description:** Returns system-wide trip punctuality statistics, broken down by route.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `format` | string | `json` (default) or `csv` |

**Example Request:**

```http
GET /api/v1/reports/punctuality
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "totalTrips": 210,
  "onTimeTrips": 178,
  "onTimeRate": 0.848,
  "averageDelayMinutes": 4.2,
  "byRoute": [
    { "routeId": 1, "routeName": "Nasr City → MCV", "onTimeRate": 0.90, "avgDelayMinutes": 2.8 },
    { "routeId": 2, "routeName": "MCV → Nasr City", "onTimeRate": 0.80, "avgDelayMinutes": 5.9 }
  ]
}
```

---

### 75. GET /reports/drivers/{id}

**Description:** Returns a performance summary for a specific driver.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{
  "driverId": 5,
  "driverName": "Mohamed Hassan",
  "totalTrips": 45,
  "onTimeRate": 0.91,
  "averageDelayMinutes": 2.1,
  "incidentCount": 1,
  "averageRating": 4.7
}
```

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Success |
| `404 Not Found` | Driver not found |

---

### 76. GET /reports/routes/{id}

**Description:** Returns a performance breakdown for a specific route, including average delay per stop.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `format` | string | `json` (default) or `csv` |

**Example Response — 200 OK:**

```json
{
  "routeId": 1,
  "routeName": "Nasr City → MCV",
  "totalTrips": 110,
  "onTimeRate": 0.90,
  "byStop": [
    { "stopId": 2, "stopName": "Nasr City Square", "avgDelayMinutes": 1.5 },
    { "stopId": 3, "stopName": "Heliopolis Club", "avgDelayMinutes": 3.2 },
    { "stopId": 1, "stopName": "MCV Main Gate", "avgDelayMinutes": 2.8 }
  ]
}
```

---

### 77. GET /reports/attendance

**Description:** Returns attendance statistics, grouped by day or route.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `routeId` | int | Filter by route |
| `groupBy` | string | `day` (default) or `route` |
| `format` | string | `json` (default) or `csv` |

**Example Response — 200 OK:**

```json
{
  "totalRecords": 500,
  "presentCount": 410,
  "absentCount": 60,
  "notifiedAbsenceCount": 30,
  "attendanceRate": 0.82,
  "groups": [
    { "groupKey": "2026-08-07", "present": 85, "absent": 12, "notifiedAbsence": 3 }
  ]
}
```

---

### 78. GET /reports/incidents

**Description:** Returns incident statistics broken down by type and severity.

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{
  "totalIncidents": 18,
  "openIncidents": 2,
  "meanTimeToResolutionMinutes": 45.2,
  "byType": [
    { "type": "Breakdown", "count": 8 },
    { "type": "Traffic", "count": 7 },
    { "type": "Accident", "count": 2 },
    { "type": "Other", "count": 1 }
  ],
  "bySeverity": [
    { "severity": 1, "count": 5 },
    { "severity": 2, "count": 7 },
    { "severity": 3, "count": 4 },
    { "severity": 4, "count": 2 }
  ]
}
```

---

## Dashboard

### 79. GET /dashboard/summary

**Description:** Returns the live KPI summary for the admin dashboard home screen.

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Example Request:**

```http
GET /api/v1/dashboard/summary
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "activeTrips": 4,
  "delayedTrips": 1,
  "openIncidents": 2,
  "pendingRequests": 7,
  "busesAvailable": 3,
  "busesOnTrip": 4,
  "busesUnderMaintenance": 1,
  "todayOnTimeRate": 0.875,
  "averageRatingLast7Days": 4.4
}
```

---

### 80. GET /dashboard/alerts

**Description:** Returns active alerts that require admin attention (stale trips, open incidents).

**Auth:** Bearer token required  
**Permission:** `ViewLiveMap`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewLiveMap`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
[
  {
    "alertType": "StaledTrip",
    "tripId": 103,
    "incidentId": null,
    "message": "Trip 103 (Route 2) has had no GPS signal for 12 minutes.",
    "createdAt": "2026-08-07T08:05:00Z"
  }
]
```

---

## Audit Logs

### 81. GET /audit-logs

**Description:** Returns a paginated, filterable audit trail of all admin and system actions.

**Auth:** Bearer token required  
**Permission:** `ViewAuditLogs`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewAuditLogs`) ✅ | Driver ❌ | Employee ❌

**Query Parameters:**

| Parameter | Type | Description |
|---|---|---|
| `userId` | int | Filter by acting user |
| `entity` | string | Filter by entity type (e.g., `User`, `Trip`, `Bus`) |
| `entityId` | string | Filter by specific entity ID |
| `action` | string | Filter by action (e.g., `Create`, `Update`, `Delete`) |
| `from` | DateTime | Date range start |
| `to` | DateTime | Date range end |
| `page` | int | Default: 1 |
| `pageSize` | int | Default: 50 |

**Example Request:**

```http
GET /api/v1/audit-logs?entity=User&action=Delete&page=1
Authorization: Bearer <access_token>
```

**Example Response — 200 OK:**

```json
{
  "items": [
    {
      "id": 9001,
      "userId": 1,
      "userName": "System Administrator",
      "action": "Delete",
      "entity": "User",
      "entityId": "99",
      "oldValues": "{\"fullName\":\"Sara Ahmed\",\"isActive\":true}",
      "newValues": null,
      "ipAddress": "10.0.0.5",
      "createdAt": "2026-08-06T11:00:00Z"
    }
  ],
  "page": 1,
  "pageSize": 50,
  "totalCount": 1,
  "totalPages": 1
}
```

---

## Settings

### 82. GET /settings

**Description:** Returns the current system-wide operational settings.

**Auth:** Bearer token required  
**Role:** `SuperAdmin`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
{
  "delayAlertThresholdMinutes": 10,
  "defaultGeofenceRadius": 500,
  "locationIntervalSeconds": 10,
  "ratingWindowHours": 24,
  "etaCacheSeconds": 30
}
```

---

### 83. PUT /settings

**Description:** Updates one or more system settings. All fields are optional — omit to keep the current value.

**Auth:** Bearer token required  
**Role:** `SuperAdmin`
**Who can call this:** SuperAdmin ✅ | Admin ❌ | Driver ❌ | Employee ❌

**Request Body:**

```json
{
  "delayAlertThresholdMinutes": 15,
  "defaultGeofenceRadius": 600,
  "locationIntervalSeconds": 10,
  "ratingWindowHours": 48,
  "etaCacheSeconds": 30
}
```

**Example Response — 200 OK:** *(Updated `SettingsDto`)*

**Status Codes:**

| Code | Meaning |
|---|---|
| `200 OK` | Settings updated |
| `400 Bad Request` | Invalid value (e.g., negative number) |

---

## Health

### 84. GET /health

**Description:** Liveness probe. Returns HTTP 200 if the API process is running. Does not check database connectivity.

**Auth:** None (public)
**Who can call this:** SuperAdmin ✅ | Admin ✅ | Driver ✅ | Employee ✅

**Example Response — 200 OK:**

```json
{
  "status": "healthy",
  "timestamp": "2026-08-07T07:00:00Z"
}
```

---

### 85. GET /health/jobs

**Description:** Returns the execution history of all Hangfire background jobs (stale trip monitor, location archival, data purge, etc.).

**Auth:** Bearer token required  
**Permission:** `ViewReports`
**Who can call this:** SuperAdmin ✅ | Admin (needs `ViewReports`) ✅ | Driver ❌ | Employee ❌

**Example Response — 200 OK:**

```json
[
  {
    "jobName": "StaleTripMonitor",
    "lastRunAt": "2026-08-07T07:00:00Z",
    "succeeded": true,
    "message": "Checked 4 active trips. 0 marked stale."
  }
]
```

---

## Enums Reference

### TripStatus

| Value | Description |
|---|---|
| `Scheduled` (0) | Trip is planned but not yet started |
| `InProgress` (1) | Trip is currently active |
| `Completed` (2) | Trip ended normally |
| `Cancelled` (3) | Trip was cancelled before it started |
| `Stale` (4) | Trip was in-progress but GPS signal was lost beyond the threshold |

### BusStatus

| Value | Description |
|---|---|
| `Available` (0) | Bus is free to be scheduled |
| `OnTrip` (1) | Bus is currently on an active trip |
| `Maintenance` (2) | Bus is under scheduled maintenance |
| `OutOfService` (3) | Bus is retired or otherwise unavailable |

### IncidentType

| Value | Description |
|---|---|
| `Breakdown` (1) | Mechanical failure |
| `Accident` (2) | Road accident |
| `Traffic` (3) | Major traffic delay |
| `Other` (4) | Anything else |

### RequestType

| Value | Description |
|---|---|
| `RouteChange` (1) | Permanent route reassignment request |
| `Absence` (2) | Absence notification |
| `LateArrival` (3) | Expected late boarding notification |
| `TemporaryStopChange` (4) | One-off boarding stop change |

### RequestStatus

| Value | Description |
|---|---|
| `Pending` (0) | Awaiting admin review |
| `Approved` (1) | Approved by admin |
| `Rejected` (2) | Rejected by admin |
| `Cancelled` (3) | Withdrawn by employee |

### NotificationType

| Value | Description |
|---|---|
| `Arrival` (1) | Bus approaching a stop |
| `Delay` (2) | Trip running late |
| `Incident` (3) | Incident reported on a route |
| `Approval` (4) | Request approved or rejected |
| `Reminder` (5) | Scheduled reminder |
| `Broadcast` (6) | Admin broadcast message |

### AbsenceReason

| Value | Description |
|---|---|
| `Sick` (1) | Medical / illness |
| `Personal` (2) | Personal leave |
| `Other` (3) | Other reason |

### AttendanceStatus

| Value | Description |
|---|---|
| `Unknown` (0) | Not yet recorded |
| `Present` (1) | Boarded the bus |
| `Absent` (2) | Did not board (unannounced) |
| `NotifiedAbsence` (3) | Did not board but notified in advance |

---

## Error Model

All errors follow [RFC 7807](https://datatracker.ietf.org/doc/html/rfc7807) Problem Details with an additional `code` field for machine-readable error identification.

**Error Response Shape:**

```json
{
  "type": "https://tools.ietf.org/html/rfc7807",
  "title": "One sentence summary of the error",
  "status": 422,
  "code": "VALIDATION_ERROR",
  "errors": {
    "employeeNumber": ["Employee number is required."],
    "password": ["Password must be at least 8 characters."]
  }
}
```

**Common Error Codes:**

| HTTP Status | Code | Meaning |
|---|---|---|
| `400` | `IF_MATCH_REQUIRED` | `If-Match` header missing on a PUT/DELETE that requires it |
| `400` | `INVALID_IF_MATCH` | `If-Match` value is not valid base64 |
| `401` | `UNAUTHORIZED` | Missing or expired access token |
| `403` | `FORBIDDEN` | Authenticated but insufficient role or permission |
| `404` | `NOT_FOUND` | Resource does not exist (or was soft-deleted) |
| `409` | `CONFLICT` | Business rule violation or optimistic concurrency mismatch |
| `422` | `VALIDATION_ERROR` | Request body failed FluentValidation rules |
| `429` | `RATE_LIMITED` | Too many requests — back off and retry |

---

*Generated from source — McvBus Backend v1.0 · ASP.NET Core 8*
