import time,statistics,sys
from fastapi.testclient import TestClient
from tests.test_security import service,AUTH,URL,DATA
from app.core import isolation
from unittest.mock import patch
app=service(timeout_seconds=0.4,concurrency=1)
with TestClient(app) as c:
    results=[]
    for _ in range(3):
        for slow in (True,False):
            original=isolation.command
            stub=lambda *_:[sys.executable,"-I","-c","import time;print('READY',flush=True);time.sleep(6)"]
            with patch.object(isolation,'command',stub if slow else original):
                start=time.monotonic()
                r=c.post(URL,headers=AUTH,json=DATA)
                print(r.status_code,round((time.monotonic()-start)*1000),app.state.workers.diagnostics(),flush=True)
                assert r.status_code==(408 if slow else 200)
                assert not app.state.workers.diagnostics()['active']
