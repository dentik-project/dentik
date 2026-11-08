-- Site chat: messages can be edited after sending; edited_at marks them «edited» for both the agent and the visitor.
ALTER TABLE site_chat_messages ADD COLUMN IF NOT EXISTS edited_at DATETIME NULL;
