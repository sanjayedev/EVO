"""Run from backend with python -m unittest discover -s tests (requires aiosqlite)."""
import sqlite3
import time
import unittest
from uuid import UUID, uuid4

from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.exc import IntegrityError

from app.schemas import StudyPlan
from app.workspace import save_plan, overview, clear_workspace


class PlanTest(unittest.IsolatedAsyncioTestCase):
    async def test_retry_order_isolation_and_rollback(self):
        sqlite3.register_adapter(UUID, str)
        engine = create_async_engine("sqlite+aiosqlite://")
        self.addAsyncCleanup(engine.dispose)
        uid = uuid4()
        async with engine.begin() as db:
            raw = await db.get_raw_connection()
            await raw.driver_connection.create_function("clock_timestamp", 0, time.time_ns)
            await db.execute(text("ATTACH DATABASE ':memory:' AS evo_private"))
            await db.execute(text("""CREATE TABLE evo_private.profiles
                (user_id TEXT PRIMARY KEY,name,level,goal,subjects,language,pace,style)"""))
            await db.execute(text("""CREATE TABLE evo_private.tasks
                (id TEXT PRIMARY KEY,user_id,title CHECK(title!='fail'),done,created_at)"""))
        plan = StudyPlan(goal="SQL", steps=[{"title":"B"},{"title":"A"}])
        for _ in range(2):
            async with engine.begin() as db:
                result = await save_plan(plan, uid, db)
                self.assertEqual([t.title for t in result.tasks], ["B","A"])
                self.assertFalse((await overview(uuid4(),db)).tasks)
        with self.assertRaises(IntegrityError):
            async with engine.begin() as db:
                await save_plan(StudyPlan(goal="Changed", steps=[{"title":"C"},{"title":"fail"}]), uid, db)
        async with engine.begin() as db:
            result = await overview(uid, db)
            self.assertEqual(result.profile.goal, "SQL")
            self.assertEqual(result.pending, 2)
            other = uuid4()
            await save_plan(plan, other, db)
            await clear_workspace(uid, db)
            cleared = await overview(uid, db)
            self.assertEqual(cleared.profile.goal, "")
            self.assertFalse(cleared.tasks)
            self.assertEqual((await overview(other, db)).pending, 2)
