import socketserver,base64
def m(f,s,d):return f"From: {f}\r\nSubject: {s}\r\nDate: {d}\r\n\r\n".encode()
M=[(m('"Martin, Paul" <p@x.fr>','Ancien','Thu, 1 Jan 2026 10:00:00 +0000'),1),(m('a@b.fr','','bad date'),1),
(m('=?UTF-8?B?'+base64.b64encode('Mairie de Lyon – état civil'.encode()).decode()+'?= <m@l.fr>','=?utf-8?Q?Votre_rendez-vous_du?=\r\n =?utf-8?Q?_12_f=C3=A9vrier?=','Mon, 28 Dec 2026 08:12:00 +0100 (CET)'),0),
(m('=?ISO-8859-1?Q?Caf=E9?= <c@x.fr>','B2 OK piège\r\n suite {12}','28 Dec 2026 09:00:00 GMT'),0),(m('=?ISO-2022-JP?B?'+base64.b64encode('日本'.encode('iso-2022-jp')).decode()+'?= <j@x.jp>','テスト'.encode().decode(),'Mon, 28 Dec 2026 11:00:00 +0900'),0)]
class H(socketserver.StreamRequestHandler):
    def handle(s):
        w=lambda b:(s.wfile.write(b),s.wfile.flush());w(b'* OK pret\r\n')
        for l in s.rfile:
            t,c=l.decode().strip().split(' ',1);print(c,flush=True)
            if c.startswith('LOGIN'):w((t+(' OK x\r\n' if r'"mot\"de\\passe"' in c else ' NO [AUTHENTICATIONFAILED] non\r\n')).encode())
            elif c=='EXAMINE INBOX':w(b'* FLAGS (\\Seen)\r\n* 5 EXISTS\r\n* 0 RECENT\r\n'+t.encode()+b' OK [READ-ONLY] fait\r\n')
            elif c.startswith('FETCH 1:5'):
                for i,(d,v) in enumerate(M):w(b'* %d FETCH (FLAGS (%s) BODY[HEADER.FIELDS (FROM SUBJECT DATE)] {%d}\r\n'%(i+1,b'\\Seen' if v else b'',len(d))+d+b')\r\n')
                w(t.encode()+b' OK fini\r\n')
            else:w(b'* BYE\r\n'+t.encode()+b' OK\r\n')
socketserver.ThreadingTCPServer.allow_reuse_address=True
socketserver.ThreadingTCPServer(('127.0.0.1',1143),H).serve_forever()
