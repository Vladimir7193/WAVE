#!/usr/bin/env python3
"""Fail-closed Linux seccomp runner; installs no dependencies, executes no shell."""
import ctypes, ctypes.util, os, sys, socket
if len(sys.argv)<2: raise SystemExit('usage: no-egress.py COMMAND [ARGS]')
lib=ctypes.CDLL(ctypes.util.find_library('seccomp') or 'libseccomp.so.2',use_errno=True)
lib.seccomp_init.argtypes=[ctypes.c_uint32];lib.seccomp_init.restype=ctypes.c_void_p
lib.seccomp_syscall_resolve_name.argtypes=[ctypes.c_char_p];lib.seccomp_syscall_resolve_name.restype=ctypes.c_int
lib.seccomp_rule_add.argtypes=[ctypes.c_void_p,ctypes.c_uint32,ctypes.c_int,ctypes.c_uint];lib.seccomp_rule_add.restype=ctypes.c_int
lib.seccomp_load.argtypes=[ctypes.c_void_p];lib.seccomp_load.restype=ctypes.c_int
ctx=lib.seccomp_init(0x7fff0000) # ALLOW; deny network capability at kernel layer.
if not ctx: raise SystemExit('seccomp init failed')
for name in ['socket','socketpair','connect','bind','listen','accept','accept4','sendto','sendmsg','sendmmsg','recvfrom','recvmsg','recvmmsg','io_uring_setup','io_uring_enter','io_uring_register']:
 nr=lib.seccomp_syscall_resolve_name(name.encode())
 if nr>=0 and lib.seccomp_rule_add(ctx,0x00050000|1,nr,0)!=0: raise SystemExit('seccomp rule failed: '+name)
if lib.seccomp_load(ctx)!=0: raise SystemExit('seccomp load failed')
try:
 socket.socket()
except PermissionError:
 print('KERNEL_SOCKET_DENIED: seccomp EPERM',flush=True)
else:
 raise SystemExit('FATAL: kernel socket probe unexpectedly allowed')
# Never inherit a caller's open sockets or secret environment.
os.closerange(3,65536)
env={'PATH':os.environ.get('PATH','/usr/bin:/bin'),'LANG':'C.UTF-8','HOME':'/nonexistent','WAVE_OFFLINE_SECCOMP':'1'}
os.execvpe(sys.argv[1],sys.argv[1:],env)
