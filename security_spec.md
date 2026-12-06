# Connectly Security Specification & Adversarial Test Plan

## 1. Data Invariants
1. **PII Isolation**: User email addresses reside exclusively in `/users/{uid}/private/info` and are readable/writable only by `request.auth.uid == uid`. Public profiles in `/users/{uid}` never contain email or phone fields.
2. **Identity Integrity**: Every document created for a profile, post, like, comment, follow edge, or notification enforces `authorId == request.auth.uid` (or `uid` / `actorId` / `followerUid == request.auth.uid`) and requires `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `createdAt`, `authorId`, `uid`, `postId`, and `recipientId` are immutable after creation; timestamps must equal `request.time`.
4. **Atomic Relational Sync**: Following/unfollowing requires synchronous creation/deletion of both `/users/{follower}/following/{target}` and `/users/{target}/followers/{follower}`, plus bounded `(+1 / -1)` counter updates. Likes require synchronous existence/absence of `/posts/{postId}/likes/{uid}` via `existsAfter()`.
5. **Volumetric Bounds**: All IDs match `^[a-zA-Z0-9_-]+$` (`<= 128` chars), captions `<= 2200` chars, comments `<= 500` chars, bios `<= 240` chars, and URLs `<= 500` chars with `https?://` or `/src/assets/` schemes only.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Profile Create**: Adding `{ isAdmin: true }` or `{ email: "leak@example.com" }` to `/users/{uid}` -> Rejected by `keys().hasOnly(...)`.
2. **Author Spoofing on Post Create**: Setting `authorId: "victim_uid"` while signed in as `attacker_uid` -> Rejected by `isValidPostCreate`.
3. **Unverified Email Write**: Creating a post with `request.auth.token.email_verified == false` -> Rejected by `isVerified()`.
4. **PII Blanket Read**: Reading `/users/{victimUid}/private/info` as another signed-in user -> Rejected by `isOwner(uid)`.
5. **Username Hijack / List Scraping**: Listing `/usernames` or deleting another user's `/usernames/{handle}` -> Rejected by `allow list: if false` and `existing().uid == request.auth.uid`.
6. **1MB Resource Poisoning in ID**: Targeting `/posts/{1500_char_string}` -> Rejected by `isValidId()`.
7. **Timestamp Forgery**: Setting `createdAt` to a backdated client timestamp on post creation -> Rejected by `incoming().createdAt == request.time`.
8. **Like Count Inflation Without Like Doc**: Updating `/posts/{postId}` with `{ likesCount: 9999 }` or `{ likesCount: existing + 1 }` without writing `/posts/{postId}/likes/{uid}` -> Rejected by `existsAfter(...)` and `+1/-1` delta check.
9. **Orphan Follow Edge**: Creating `/users/{victim}/followers/{attacker}` without synchronously creating `/users/{attacker}/following/{victim}` -> Rejected by `existsAfter(...)`.
10. **Self-Follow / Self-Notification**: Creating `/users/{uid}/followers/{uid}` or `/users/{uid}/notifications/{id}` with `actorId == uid` -> Rejected by `uid != request.auth.uid`.
11. **Comment Content / Ownership Tampering**: Updating an existing comment or deleting another user's comment on someone else's post -> Rejected by `allow update: if false` and comment/post owner check.
12. **Notification Content Modification**: Modifying `actorId`, `type`, or `postPreviewText` on `/users/{uid}/notifications/{id}` during a read-mark update -> Rejected by `affectedKeys().hasOnly(['read'])`.
