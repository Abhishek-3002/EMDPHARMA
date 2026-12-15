# EMD PHARMA – Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Admin Exclusivity**: Only an authenticated user with `request.auth.token.email_verified == true` and `request.auth.token.email.lower() == 'emdpharmateam@gmail.com'` is granted `isAdmin()`. No user document field (`role`, `status`) can grant admin access.
2. **Customer Approval Gate**: New users creating `/users/{uid}` MUST set `role == 'customer'`, `status == 'PENDING'`, `deletionRequested == false`, and `uid == request.auth.uid`. Customers CANNOT self-approve (`APPROVED`) or elevate roles.
3. **Private Business Data Isolation**: Only `APPROVED` customers (`isApprovedCustomer()`) or `isAdmin()` can create or read `/order_enquiries`, read `/ledger_entries`, or read `/invoices`. Pending, Rejected, or Blocked customers are denied at the database layer.
4. **PII Isolation**: `/users`, `/connect_enquiries`, `/complaints`, `/ledger_entries`, `/invoices`, and `/notifications` never allow blanket `isSignedIn()` reads or unfiltered `list` queries. Every `allow list` validates `resource.data.<ownerField> == request.auth.uid` or `isAdmin()`.
5. **Immutable Audit Trail & Timestamps**: `/admin_logs` cannot be updated or deleted once created. All `createdAt` and `updatedAt` timestamps must match `request.time`, and `createdAt`/owner IDs are immutable on update.
6. **Non-PII Public Ticket Tracking**: `/complaint_status/{ticketId}` stores only `ticketId`, `category`, `status`, and `updatedAt` with single-document `get` access and zero `list` access so visitors can track a ticket by ID without exposing PII.

## 2. The "Dirty Dozen" Adversarial Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Approval Escalation**: Customer creates `/users/{uid}` with `{ status: 'APPROVED', role: 'customer', ... }`.
2. **Admin Role Injection**: Customer updates `/users/{uid}` adding `{ role: 'admin' }` or `{ isAdmin: true }`.
3. **Email Spoofing Admin Bypass**: Token with `email: 'emdpharmateam@gmail.com'` and `email_verified: false` attempts to list `/users`.
4. **Pending Customer Order Bypass**: User with `status: 'PENDING'` creates `/order_enquiries/{id}` with valid items.
5. **Cross-Customer Ledger Theft**: Approved Customer A attempts `get` or `list` on `/ledger_entries` belonging to Customer B.
6. **Customer Ledger Fabrication**: Approved Customer A attempts `create` on `/ledger_entries` with a fake `PAYMENT` entry.
7. **Shadow Field Injection (Users)**: Customer updates `/users/{uid}` with `{ pharmacyName: 'Valid', creditLimit: 999999 }`.
8. **ID Poisoning**: Attacker writes `/products/<200-char-invalid-id-with-spaces>` or oversized strings exceeding schema `maxLength`.
9. **Terminal State Tampering**: Customer updates a `COMPLETED` or `CANCELLED` order enquiry back to `NEW`.
10. **Client Timestamp Forgery**: Customer creates `/order_enquiries/{id}` with a backdated client timestamp instead of `serverTimestamp()`.
11. **Audit Log Erasure**: Even Admin attempts `delete` or `update` on `/admin_logs/{logId}`.
12. **PII Blanket Scraping**: Authenticated non-admin attempts unfiltered `list` on `/complaints` or `/connect_enquiries`.
