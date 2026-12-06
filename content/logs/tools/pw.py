import hashlib,os,hmac,time
def h(pw,salt=None,n=2**14):
    salt=salt or os.urandom(16)
    return salt,hashlib.scrypt(pw.encode(),salt=salt,n=n,r=8,p=1,dklen=32)
def ok(pw,salt,d): return hmac.compare_digest(h(pw,salt)[1],d)
s,d=h("correct horse battery staple")
print(ok("correct horse battery staple",s,d),ok("wrong",s,d),len(s),len(d))
t=time.time(); h("x"); print("one hash ms:",round((time.time()-t)*1000))
print("same pw different salt equal?",h("a")[1]==h("a")[1])
print("md5 of 'password':",hashlib.md5(b"password").hexdigest())
