# Problem archiving

## 2026-12-15

- The owner requested an admin MCP action to unpublish a problem by archiving it, without deleting it.
- The answer protocol now distinguishes published problems from archived records. An archived id cannot receive a new submission.
- Definitions, programs, accepted work, receipts and historical credit remain stored. Admins can still read archived records.
- The admin action records a reason, actor and time. Repeating it preserves the first archive record.
- The management dashboard exposes `pol_unpublish_problem`. The action requires write access and explicit confirmation.
- Final integration kept the concurrently updated branding and aligned its icon regression tests with the transparent 512-pixel source mark. No branding code changed in the correction.
