CREATE TABLE IF NOT EXISTS customers (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  display_name TEXT NOT NULL
    CHECK (char_length(btrim(display_name)) > 0 AND char_length(display_name) <= 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS conversations (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'handed_over', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_conversations_customer_id
  ON conversations (customer_id);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  sender TEXT NOT NULL
    CHECK (sender IN ('customer', 'ai', 'owner')),
  content TEXT NOT NULL
    CHECK (char_length(btrim(content)) > 0),
  confidence DOUBLE PRECISION NULL
    CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation_id_created_at
  ON messages (conversation_id, created_at);

CREATE TABLE IF NOT EXISTS faqs (
  id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  question TEXT NOT NULL
    CHECK (char_length(btrim(question)) > 0 AND char_length(question) <= 500),
  answer TEXT NOT NULL
    CHECK (char_length(btrim(answer)) > 0 AND char_length(answer) <= 5000),
  category TEXT NULL
    CHECK (category IS NULL OR (char_length(btrim(category)) > 0 AND char_length(category) <= 100)),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
