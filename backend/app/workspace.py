from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy import text
from .auth import learner_id
from .schemas import Profile, Task, TaskCreate, TaskUpdate, Overview, StudyPlan

router = APIRouter(prefix="/api/v1")

async def connection(request: Request):
    engine = request.app.state.engine
    if engine is None:
        raise HTTPException(503, "Database not configured")
    async with engine.begin() as conn:
        yield conn

@router.get("/students/me", response_model=Profile)
async def profile(uid: UUID = Depends(learner_id), db=Depends(connection)):
    row = (await db.execute(text("SELECT name, level, goal, subjects, language, pace, style FROM evo_private.profiles WHERE user_id=:uid"), {"uid":uid})).mappings().first()
    return Profile(**row) if row else Profile()

@router.put("/students/me", response_model=Profile)
async def save_profile(body: Profile, uid: UUID = Depends(learner_id), db=Depends(connection)):
    await db.execute(text("""INSERT INTO evo_private.profiles (user_id,name,level,goal,subjects,language,pace,style)
        VALUES (:uid,:name,:level,:goal,:subjects,:language,:pace,:style) ON CONFLICT (user_id) DO UPDATE
        SET name=EXCLUDED.name,level=EXCLUDED.level,goal=EXCLUDED.goal,subjects=EXCLUDED.subjects,language=EXCLUDED.language,pace=EXCLUDED.pace,style=EXCLUDED.style"""), {"uid":uid, **body.model_dump()})
    return body

async def read_tasks(db, uid):
    rows = (await db.execute(text("SELECT id,title,done FROM evo_private.tasks WHERE user_id=:uid ORDER BY created_at,id"), {"uid":uid})).mappings().all()
    return [Task(**row) for row in rows]

@router.get("/tasks", response_model=list[Task])
async def tasks(uid: UUID = Depends(learner_id), db=Depends(connection)):
    return await read_tasks(db,uid)

@router.post("/tasks", response_model=Task, status_code=201)
async def add_task(body: TaskCreate, uid: UUID = Depends(learner_id), db=Depends(connection)):
    task = Task(id=uuid4(),title=body.title)
    await db.execute(text("INSERT INTO evo_private.tasks (id,user_id,title,done) VALUES (:id,:uid,:title,:done)"), {"uid":uid, **task.model_dump()})
    return task

@router.patch("/tasks/{task_id}", response_model=Task)
async def update_task(task_id: UUID, body: TaskUpdate, uid: UUID = Depends(learner_id), db=Depends(connection)):
    row = (await db.execute(text("UPDATE evo_private.tasks SET done=:done WHERE id=:id AND user_id=:uid RETURNING id,title,done"), {"done":body.done,"id":task_id,"uid":uid})).mappings().first()
    if not row:
        raise HTTPException(404,"Task not found")
    return Task(**row)

@router.delete("/tasks/{task_id}", status_code=204)
async def delete_task(task_id: UUID, uid: UUID = Depends(learner_id), db=Depends(connection)):
    result = await db.execute(text("DELETE FROM evo_private.tasks WHERE id=:id AND user_id=:uid"), {"id":task_id,"uid":uid})
    if not result.rowcount:
        raise HTTPException(404,"Task not found")

@router.get("/overview", response_model=Overview)
async def overview(uid: UUID = Depends(learner_id), db=Depends(connection)):
    p = await profile(uid,db)
    items = await read_tasks(db,uid)
    completed = sum(t.done for t in items)
    return Overview(profile=p,tasks=items,completed=completed,pending=len(items)-completed,next_task=next((t for t in items if not t.done),None))

@router.post("/plans", response_model=Overview)
async def save_plan(body: StudyPlan, uid: UUID = Depends(learner_id), db=Depends(connection)):
    # Serialize retries per learner. Only update the goal, preserving profile edits.
    await db.execute(text("""INSERT INTO evo_private.profiles
        (user_id,name,level,goal,subjects,language,pace,style)
        VALUES (:uid,'','',:goal,'','','','')
        ON CONFLICT (user_id) DO UPDATE SET goal=EXCLUDED.goal"""),
        {"uid": uid, "goal": body.goal})
    existing = {item.title for item in await read_tasks(db, uid)}
    for step in body.steps:
        if step.title in existing:
            continue
        # now() is constant within a transaction. Preserve the recommended order.
        await db.execute(text("""INSERT INTO evo_private.tasks
            (id,user_id,title,done,created_at) VALUES (:id,:uid,:title,false,clock_timestamp())"""),
            {"uid": uid, "id": uuid4(), "title": step.title})
        existing.add(step.title)
    return await overview(uid, db)

@router.delete("/workspace", status_code=204)
async def clear_workspace(uid: UUID = Depends(learner_id), db=Depends(connection)):
    # One transaction, scoped to the authenticated learner.
    await db.execute(text("DELETE FROM evo_private.tasks WHERE user_id=:uid"), {"uid": uid})
    await db.execute(text("DELETE FROM evo_private.profiles WHERE user_id=:uid"), {"uid": uid})
