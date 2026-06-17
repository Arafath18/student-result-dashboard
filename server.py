import http.server
import socketserver
import json

PORT = 8080

class CustomHTTPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/log':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                log_entry = json.loads(post_data.decode('utf-8'))
                log_msg = f"[{log_entry.get('type', 'LOG')}] {log_entry.get('message')}\n"
                if log_entry.get('stack'):
                    log_msg += f"  Stack: {log_entry.get('stack')}\n"
                
                print(f"[BROWSER] {log_msg.strip()}")
                with open('browser_console.log', 'a', encoding='utf-8') as f:
                    f.write(log_msg)
            except Exception as e:
                print(f"Error parsing log: {e}")
                
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(b'{"status":"ok"}')
        else:
            super().do_POST()

# Allow address reuse
socketserver.TCPServer.allow_reuse_address = True
handler = CustomHTTPRequestHandler
try:
    with socketserver.TCPServer(("127.0.0.1", PORT), handler) as httpd:
        print(f"Serving on port {PORT}")
        httpd.serve_forever()
except Exception as err:
    print(f"Failed to start server: {err}")
