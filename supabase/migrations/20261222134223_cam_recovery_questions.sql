-- Only username-auth (service_role) can read or change this RLS-protected table.
-- NULL keeps the existing single-use code flow until the owner opts in.
alter table public.ae_auth_accounts
  add column recovery_questions jsonb,
  add constraint ae_auth_recovery_questions_valid check (
    recovery_questions is null or (
      jsonb_typeof(recovery_questions) = 'object'
      and recovery_questions ?& array['v','ids','salt','digest']
      and recovery_questions->>'v' = '1'
      and jsonb_typeof(recovery_questions->'ids') = 'array'
      and jsonb_array_length(recovery_questions->'ids') = 2
      and recovery_questions->'ids'->>0 <> recovery_questions->'ids'->>1
      and recovery_questions->>'salt' ~ '^[0-9a-f]{64}$'
      and recovery_questions->>'digest' ~ '^[0-9a-f]{64}$'
    ) is true
  );
