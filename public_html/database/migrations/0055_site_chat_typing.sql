-- Online chat: «typing…» indicator in both directions (last time the visitor / the agent typed).
ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS visitor_typing_at DATETIME NULL;
ALTER TABLE site_chats ADD COLUMN IF NOT EXISTS agent_typing_at DATETIME NULL;
