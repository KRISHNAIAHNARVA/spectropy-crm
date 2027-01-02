-- Enquiries sent from the public forms at /enquiry. They stay out of the crm_state JSON document
-- because anyone can send one. `details` is the JSON of the answers in src/enquiry-forms.mjs.
CREATE TABLE IF NOT EXISTS enquiries (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('sales', 'academic', 'samples')),
  status TEXT NOT NULL DEFAULT 'New' CHECK (status IN ('New', 'In progress', 'Closed')),
  details TEXT NOT NULL,
  assigned_to TEXT NOT NULL DEFAULT '',
  sender_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS enquiries_created ON enquiries (created_at);
CREATE INDEX IF NOT EXISTS enquiries_status ON enquiries (status);
CREATE INDEX IF NOT EXISTS enquiries_assigned ON enquiries (assigned_to, created_at);
CREATE INDEX IF NOT EXISTS enquiries_sender ON enquiries (sender_hash, created_at);
