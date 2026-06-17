import http.server
import json
import os

PORT = 8080

class LoggerHandler(http.server.SimpleHTTPRequestHandler):
    def do_POST(self):
        if self.path == '/log':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                log_data = json.loads(post_data.decode('utf-8'))
                log_msg = f"[{log_data.get('type', 'INFO')}] {log_data.get('message')}"
                if log_data.get('stack'):
                    log_msg += f"\nStack: {log_data.get('stack')}"
                
                print(log_msg)
                with open('browser_console.log', 'a', encoding='utf-8') as f:
                    f.write(log_msg + '\n')
            except Exception as e:
                print(f"Error logging: {e}")
                
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(b'{"status":"ok"}')
        else:
            self.send_error(404, "File not found")

if __name__ == '__main__':
    server_address = ('127.0.0.1', PORT)
    httpd = http.server.HTTPServer(server_address, LoggerHandler)
    print(f"Server running on http://127.0.0.1:{PORT}")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
