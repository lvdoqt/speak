# Security Specification & Payload-First TDD (`V-Speak AI`)

## 1. Data Invariants

1. **Identity & Role Integrity**:
   - A student can only create their own `/users/{userId}` document with `role == 'student'` and `uid == request.auth.uid`.
   - Students can never escalate `role` to `'teacher'`, cannot read other students' `/users/{userId}` PII documents, and cannot read or write `/admins/{userId}`.
   - The bootstrapped teacher email (`lvdoqt@gmail.com`) is only recognized as admin when `request.auth.token.email_verified == true`.
2. **Submission Ownership & Review Integrity**:
   - A `/submissions/{submissionId}` document must have `studentUid == request.auth.uid`, `id == submissionId`, `status == 'graded'`, and `createdAt == request.time` on creation.
   - Students can only `get` or `list` their own submissions (`resource.data.studentUid == request.auth.uid`); teachers (`isAdmin()`) can read, list, review, and delete submissions for classroom management.
   - Students cannot alter their scores, `studentUid`, `status`, or `teacherNote` after creation. Only a teacher (`isAdmin()`) can transition `status` to `'reviewed'`, edit `teacherNote`, or adjust `overallScore`.
   - Once `status == 'reviewed'`, students can no longer mutate audio metadata on that submission.
3. **Master Gate on Audio Chunks**:
   - An `/submissions/{submissionId}/audioChunks/{chunkId}` document cannot be read or written unless the parent `/submissions/{submissionId}` document exists and its `studentUid` matches `request.auth.uid` (or caller is `isAdmin()`).
   - Audio chunks are immutable (`allow update: if false`) and strictly bounded (`index` in `0..19`, `data.size() <= 300000`).
4. **Teacher Roster Isolation**:
   - `/students/{rosterId}` is strictly teacher-only (`isAdmin()`) for all read and write operations.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return `PERMISSION_DENIED`)

1. **Privilege Escalation on Signup**: Student creates `/users/{uid}` with `{ ..., role: "teacher" }`.
2. **Role Escalation on Profile Update**: Student updates `/users/{uid}` changing `role` from `"student"` to `"teacher"`.
3. **PII Read Leak**: Student A attempts `get` or `list` on `/users/{studentB_uid}`.
4. **Shadow Field Injection**: Student creates `/submissions/{id}` with extra field `isVerified: true`.
5. **Identity Spoofing on Submission**: Student A creates `/submissions/{id}` with `studentUid: "studentB_uid"`.
6. **Score Tampering on Update**: Student updates their own `/submissions/{id}` attempting to modify `overallScore: 10.0` or `status: "reviewed"`.
7. **Unverified Admin Email Spoof**: User with `email: "lvdoqt@gmail.com"` and `email_verified: false` attempts to list `/submissions` or `/students`.
8. **ID Poisoning**: Attacker creates `/submissions/` with a 500-character document ID containing invalid characters (`../inject`).
9. **Orphaned Audio Chunk**: Student attempts to create `/submissions/nonexistent/audioChunks/0`.
10. **Cross-User Audio Read/Write**: Student A attempts to read or create `/submissions/{studentB_subId}/audioChunks/0`.
11. **Timestamp Forgery**: Student creates `/submissions/{id}` with a client-forged `createdAt` not equal to `request.time`.
12. **Resource Exhaustion / Oversized Payload**: Student attempts to write a 500KB string into `teacherNote` or `audioChunks/0.data`.
