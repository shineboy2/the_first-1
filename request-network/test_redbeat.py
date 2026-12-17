import sys
import redis
from workers.celery_app import celery_app
from redbeat.schedulers import RedBeatScheduler

scheduler = RedBeatScheduler(app=celery_app)
entries = scheduler.schedule
for key, entry in entries.items():
    print(key, entry.name)
