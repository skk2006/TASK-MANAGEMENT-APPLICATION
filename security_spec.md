# Security Specification for TaskFlow

## Data Invariants
1. A task must have an `ownerId` matching the authenticated user's UID.
2. A task must have a valid `status` ('todo', 'in-progress', 'done').
3. A task must have a valid `priority` ('low', 'medium', 'high').
4. A task's `createdAt` timestamp must be equal to the server time during creation.
5. A user's profile can only be created with their own UID.

## The "Dirty Dozen" Payloads (Designed to Fail)
1. **Malicious Task Create (Wrong Owner)**: `ownerId: "someone_else_uid"`
2. **Malicious Task Create (Evil Status)**: `status: "deleted_all_data"`
3. **Malicious Task Create (Giant ID)**: `id: "A" * 2000`
4. **Malicious Task Update (Change Owner)**: Attempt to change `ownerId` on an existing task.
5. **Malicious Task Update (Change CreatedAt)**: Attempt to change `createdAt` on an existing task.
6. **Malicious User Create (Spoofing)**: Attempt to create `users/victim_uid` with my own auth token.
7. **Malicious Task Create (Missing Field)**: Create task without `status`.
8. **Malicious Task Update (Illegal Field)**: Attempt to add `isAdmin: true` to a task document.
9. **Malicious Task Update (Broken Status)**: Update status to `void`.
10. **Malicious Read (Scraping)**: Try to list all tasks without `where('ownerId', '==', uid)`.
11. **Malicious Write (Denial of Wallet)**: Inject a 1MB string into the `title` field.
12. **Malicious Delete (Other's Task)**: Attempt to delete a task I don't own.

## Test Runner (Draft)
A `firestore.rules.test.ts` would be used to verify these. Since I am an agent, I will ensure the rules handle these explicitly.
