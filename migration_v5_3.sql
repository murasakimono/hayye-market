CREATE TABLE IF NOT EXISTS user_event_votes (
    workspace_id INTEGER NOT NULL DEFAULT 1,
    event_id TEXT NOT NULL,
    vote_metehan TEXT NOT NULL DEFAULT '',
    vote_ilayda TEXT NOT NULL DEFAULT '',
    vote_self TEXT NOT NULL DEFAULT '',
    ticket_bought INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (workspace_id, event_id)
);

INSERT OR IGNORE INTO user_event_votes (workspace_id, event_id, vote_metehan, vote_ilayda, ticket_bought)
SELECT 1, event_id, vote_metehan, vote_ilayda, ticket_bought FROM event_votes;
