import sqlite3
from contextlib import contextmanager
from app.config import get_settings


def get_db_path() -> str:
    return get_settings().database_path


@contextmanager
def get_db():
    conn = sqlite3.connect(get_db_path(), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def _column_exists(cursor, table: str, column: str) -> bool:
    cols = [r["name"] for r in cursor.execute(f"PRAGMA table_info({table})").fetchall()]
    return column in cols


def init_db():
    with get_db() as conn:
        cursor = conn.cursor()

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('admin', 'staff')),
                is_active INTEGER DEFAULT 1,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_jti TEXT NOT NULL UNIQUE,
                expires_at TEXT NOT NULL,
                revoked INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS businesses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                business_type TEXT DEFAULT 'Hotel & Restaurant',
                description TEXT DEFAULT '',
                response_preferences TEXT DEFAULT '',
                default_tone TEXT DEFAULT 'Professional',
                preferred_language TEXT DEFAULT 'English',
                response_length TEXT DEFAULT 'Medium',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS business_memberships (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                business_id INTEGER NOT NULL,
                UNIQUE(user_id, business_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS reviews (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                external_review_id TEXT,
                business_id INTEGER,
                business_name TEXT DEFAULT 'Grand Horizon Hotel & Bistro',
                review_text TEXT NOT NULL,
                rating REAL,
                review_date TEXT,
                source_url TEXT,
                source_platform TEXT DEFAULT 'Direct',
                is_synthetic INTEGER DEFAULT 0,
                uploaded_by INTEGER,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE
            )
        """)

        if not _column_exists(cursor, "reviews", "business_id"):
            cursor.execute("ALTER TABLE reviews ADD COLUMN business_id INTEGER")
        if not _column_exists(cursor, "reviews", "uploaded_by"):
            cursor.execute("ALTER TABLE reviews ADD COLUMN uploaded_by INTEGER")

        # Ensure default business exists and link any orphaned reviews
        default_biz = cursor.execute(
            "SELECT id FROM businesses WHERE name = 'Grand Horizon Hotel & Bistro'"
        ).fetchone()
        if not default_biz:
            cursor.execute(
                """
                INSERT INTO businesses (name, business_type, description)
                VALUES ('Grand Horizon Hotel & Bistro', 'Hotel & Restaurant', 'Default hospitality property')
                """
            )
            default_biz_id = cursor.lastrowid
        else:
            default_biz_id = default_biz["id"]

        cursor.execute(
            "UPDATE reviews SET business_id = ? WHERE business_id IS NULL",
            (default_biz_id,),
        )

        # Sentiment results (supports Insufficient Content)
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS sentiment_results (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                review_id INTEGER NOT NULL UNIQUE,
                sentiment TEXT NOT NULL CHECK(sentiment IN ('Positive', 'Negative', 'Neutral', 'Insufficient Content')),
                confidence REAL,
                keywords TEXT DEFAULT '[]',
                main_point TEXT,
                explanation TEXT,
                is_demo INTEGER DEFAULT 0,
                analyzed_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS themes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                business_id INTEGER,
                name TEXT NOT NULL,
                description TEXT,
                summary TEXT,
                common_complaints TEXT DEFAULT '[]',
                suggested_improvements TEXT DEFAULT '[]',
                priority TEXT DEFAULT 'Normal',
                requires_attention INTEGER DEFAULT 0,
                is_demo INTEGER DEFAULT 0,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        if not _column_exists(cursor, "themes", "business_id"):
            cursor.execute("ALTER TABLE themes ADD COLUMN business_id INTEGER")
        if not _column_exists(cursor, "themes", "common_complaints"):
            cursor.execute("ALTER TABLE themes ADD COLUMN common_complaints TEXT DEFAULT '[]'")
        if not _column_exists(cursor, "themes", "suggested_improvements"):
            cursor.execute("ALTER TABLE themes ADD COLUMN suggested_improvements TEXT DEFAULT '[]'")
        if not _column_exists(cursor, "themes", "priority"):
            cursor.execute("ALTER TABLE themes ADD COLUMN priority TEXT DEFAULT 'Normal'")

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS review_themes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                review_id INTEGER NOT NULL,
                theme_id INTEGER NOT NULL,
                sentiment_context TEXT DEFAULT 'Neutral',
                UNIQUE(review_id, theme_id),
                FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE,
                FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS overall_summaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                business_id INTEGER,
                executive_summary TEXT NOT NULL,
                detailed_analysis TEXT NOT NULL,
                overall_satisfaction TEXT,
                most_appreciated TEXT DEFAULT '[]',
                common_complaints TEXT DEFAULT '[]',
                frequent_themes TEXT DEFAULT '[]',
                improvement_areas TEXT DEFAULT '[]',
                suggested_actions TEXT DEFAULT '[]',
                evidence_links TEXT DEFAULT '[]',
                is_demo INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)
        if not _column_exists(cursor, "overall_summaries", "business_id"):
            cursor.execute("ALTER TABLE overall_summaries ADD COLUMN business_id INTEGER")
        if not _column_exists(cursor, "overall_summaries", "evidence_links"):
            cursor.execute("ALTER TABLE overall_summaries ADD COLUMN evidence_links TEXT DEFAULT '[]'")

        # Generated responses with full Human-in-the-Loop statuses
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS generated_responses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                review_id INTEGER NOT NULL UNIQUE,
                original_ai_response TEXT NOT NULL,
                current_response TEXT NOT NULL,
                tone TEXT DEFAULT 'Professional',
                status TEXT NOT NULL DEFAULT 'Draft',
                created_by_user_id INTEGER,
                approved_by_user_id INTEGER,
                approved_at TEXT,
                rejection_reason TEXT,
                is_demo INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE
            )
        """)
        for col, col_def in [
            ("tone", "TEXT DEFAULT 'Professional'"),
            ("created_by_user_id", "INTEGER"),
            ("approved_by_user_id", "INTEGER"),
            ("approved_at", "TEXT"),
            ("rejection_reason", "TEXT"),
        ]:
            if not _column_exists(cursor, "generated_responses", col):
                cursor.execute(f"ALTER TABLE generated_responses ADD COLUMN {col} {col_def}")

        # Migrate generated_responses if it has the legacy CHECK constraint
        gr_sql_row = cursor.execute(
            "SELECT sql FROM sqlite_master WHERE type='table' AND name='generated_responses'"
        ).fetchone()
        if gr_sql_row and "PENDING APPROVAL" in (gr_sql_row["sql"] or ""):
            cursor.execute("PRAGMA foreign_keys = OFF")
            cursor.execute("""
                CREATE TABLE generated_responses_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    review_id INTEGER NOT NULL UNIQUE,
                    original_ai_response TEXT NOT NULL,
                    current_response TEXT NOT NULL,
                    tone TEXT DEFAULT 'Professional',
                    status TEXT NOT NULL DEFAULT 'Draft',
                    created_by_user_id INTEGER,
                    approved_by_user_id INTEGER,
                    approved_at TEXT,
                    rejection_reason TEXT,
                    is_demo INTEGER DEFAULT 0,
                    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE
                )
            """)
            cursor.execute("""
                INSERT INTO generated_responses_new (
                    id, review_id, original_ai_response, current_response, status,
                    is_demo, created_at, updated_at
                )
                SELECT id, review_id, original_ai_response, current_response,
                    CASE status
                        WHEN 'PENDING APPROVAL' THEN 'Pending Approval'
                        WHEN 'APPROVED' THEN 'Approved'
                        WHEN 'REJECTED' THEN 'Rejected'
                        ELSE status
                    END,
                    is_demo, created_at, updated_at
                FROM generated_responses
            """)
            cursor.execute("DROP TABLE generated_responses")
            cursor.execute("ALTER TABLE generated_responses_new RENAME TO generated_responses")
            cursor.execute("PRAGMA foreign_keys = ON")

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS approval_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                response_id INTEGER NOT NULL,
                review_id INTEGER NOT NULL,
                actor_user_id INTEGER,
                actor_name TEXT,
                action TEXT NOT NULL,
                previous_status TEXT,
                new_status TEXT,
                edited_text TEXT,
                notes TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (response_id) REFERENCES generated_responses(id) ON DELETE CASCADE,
                FOREIGN KEY (review_id) REFERENCES reviews(id) ON DELETE CASCADE
            )
        """)
        if not _column_exists(cursor, "approval_history", "actor_user_id"):
            cursor.execute("ALTER TABLE approval_history ADD COLUMN actor_user_id INTEGER")
        if not _column_exists(cursor, "approval_history", "actor_name"):
            cursor.execute("ALTER TABLE approval_history ADD COLUMN actor_name TEXT")

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS evaluation_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                total_cases INTEGER NOT NULL,
                correct_count INTEGER NOT NULL,
                accuracy REAL NOT NULL,
                precision_macro REAL NOT NULL,
                recall_macro REAL NOT NULL,
                f1_macro REAL NOT NULL,
                theme_overlap_score REAL NOT NULL,
                is_demo INTEGER DEFAULT 0,
                notes TEXT,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )
        """)

        cursor.execute("""
            CREATE TABLE IF NOT EXISTS evaluation_cases (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER NOT NULL,
                case_index INTEGER NOT NULL,
                review_text TEXT NOT NULL,
                expected_sentiment TEXT NOT NULL,
                actual_sentiment TEXT NOT NULL,
                is_correct INTEGER NOT NULL,
                expected_themes TEXT DEFAULT '[]',
                actual_themes TEXT DEFAULT '[]',
                failure_reason TEXT,
                FOREIGN KEY (run_id) REFERENCES evaluation_runs(id) ON DELETE CASCADE
            )
        """)
