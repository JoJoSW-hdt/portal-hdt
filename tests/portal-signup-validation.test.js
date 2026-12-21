import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const authModal = readFileSync(
  new URL("../src/components/AuthModal.jsx", import.meta.url),
  "utf8",
);

test("signup input limits match the database profile constraints", () => {
  assert.match(authModal, /Nick do portal<input required minLength="3" maxLength="24"/);
  assert.match(authModal, /Nome de exibição<input required minLength="1" maxLength="60"/);
});


test("new members are asked to choose email updates on their first approved access", () => {
  const migration = readFileSync(new URL("../supabase/migrations/20261221100000_email_updates_preferences.sql", import.meta.url), "utf8");
  assert.match(migration, /email_updates_prompt_required boolean not null default false/i);
  assert.match(migration, /email_updates_enabled, email_updates_prompt_required/i);
  assert.match(migration, /false, true/i);
  assert.match(migration, /set_my_email_updates_preference/i);
  const prompt = readFileSync(new URL("../src/components/EmailUpdatesPrompt.jsx", import.meta.url), "utf8");
  assert.match(prompt, /Quero receber novidades por e-mail/);
  assert.match(prompt, /Não quero receber/);
});

test("profile exposes an editable email updates preference", () => {
  assert.match(authModal, /primeira entrada no portal/);
  const profileForm = readFileSync(new URL("../src/components/ProfileEditForm.jsx", import.meta.url), "utf8");
  assert.match(profileForm, /Receber novidades por e-mail/);
});
