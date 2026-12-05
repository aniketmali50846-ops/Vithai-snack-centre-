# Security Specification — विठाई Snack Centre Firestore Rules

## 1. Data Invariants
1. **Shop Ownership (`/shops/{shopId}`)**: Only the authenticated, email-verified owner (`request.auth.uid == shopId` and `ownerId == request.auth.uid`) may read or write shop settings, phone, address, and Google location.
2. **Master Gate**: Every subcollection (`menuItems`, `orders`, `documents`) must verify the parent `/shops/{shopId}` document exists and belongs to `request.auth.uid` (`get(...).data.ownerId == request.auth.uid`).
3. **Immutable Ownership & Timestamps**: `ownerId` and `createdAt` are immutable once created; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Payload Boundaries**: Every string field has strict `.size()` bounds matching `firebase-blueprint.json`; arrays (`order.items`) are strictly bounded (`size >= 1 && size <= 50`) and type-checked (`items[0] is map`).
5. **No Shadow Fields**: Both `keys().hasAll(...)` and `keys().hasOnly(...)` are enforced on `create`, and `affectedKeys().hasOnly(...)` is enforced per update action.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Fail with PERMISSION_DENIED)
1. Unauthenticated read on `/shops/{shopId}`.
2. Authenticated user A reading user B's `/shops/{B}/orders/{orderId}` (cross-tenant read).
3. Unverified email user (`email_verified == false`) attempting `create` on `/shops/{uid}`.
4. Creating `/shops/{uid}` with spoofed `ownerId: "other-uid"`.
5. Creating `/shops/{uid}` with an unallowed shadow field (`isAdmin: true`).
6. Creating `/shops/{uid}/menuItems/bad$id` with invalid characters in `{itemId}`.
7. Creating a menu item with `name.size() > 100` or `singlePrice: -10`.
8. Updating `/shops/{uid}` attempting to mutate immutable `ownerId` or `createdAt`.
9. Creating an order with `items: []` (empty array) or `items.size() > 50`.
10. Creating an order with client-forged `createdAt` instead of `request.time`.
11. Creating a `BusinessDocument` with `fileDataUrl.size() > 650000` (payload bloat).
12. Deleting or updating a subcollection doc when `shopId != request.auth.uid`.
