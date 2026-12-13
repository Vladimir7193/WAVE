#!/usr/bin/env python3
"""No execution of source application; exact six textual adapter edits only."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]
s=(root/'baseline/scanner.mjs').read_text()
replacements=[("from './engine.mjs'", "from '../baseline/engine.mjs'"), ("from './store.mjs'", "from '../baseline/store.mjs'"), ('now=()=>Date.now(),top=100}', 'now=()=>Date.now(),top=100,engineFactory=(config,state)=>new Engine(config,state)}'), ('this.dir=dir;', 'this.engineFactory=engineFactory;this.dir=dir;'), ('new Engine(this.state.config,s)', 'this.engineFactory(this.state.config,s,k)'), ('eng=new Engine(this.state.config);', 'eng=this.engineFactory(this.state.config,undefined,key);')]
for old,new in replacements:
 if s.count(old)!=1: raise SystemExit('SCANNER_SOURCE_DRIFT: '+old)
 s=s.replace(old,new)
(root/'src/scanner-offline.mjs').write_text('// GENERATED allocation-only adapter; see tools/generate-scanner-offline.py. Offline harness only.\n'+s)
