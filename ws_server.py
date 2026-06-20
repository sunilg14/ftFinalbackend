import asyncio
import threading
import queue
import websockets
import json
import traceback

class ChartWebSocketServer:
    def __init__(self, host="127.0.0.1", port=8765):
        self.host = host
        self.port = port

        self.loop = None
        self.thread = None
        self.server = None
        self.clients = set()

        self.out_q = queue.Queue()
        self.stop_event = asyncio.Event()

        self.on_message_callback = None

        self.in_q = queue.Queue()   # ✅ NEW (incoming messages for main thread)

    def set_message_callback(self, callback):
        """
        callback(data_dict)
        """
        self.on_message_callback = callback

    # ------------------------------------------------------
    def start(self):
        if self.thread:
            return

        self.thread = threading.Thread(target=self._run_loop, daemon=True)
        self.thread.start()

    # ------------------------------------------------------
    def _run_loop(self):
        self.loop = asyncio.new_event_loop()
        asyncio.set_event_loop(self.loop)

        try:
            self.loop.run_until_complete(self._start_async())
            self.loop.run_forever()
        except Exception as e:
            print("WS Server crashed:", e)
            traceback.print_exc()
        finally:
            # Cancel all pending tasks
            pending = asyncio.all_tasks(self.loop)
            for t in pending:
                t.cancel()

            try:
                self.loop.run_until_complete(asyncio.gather(*pending, return_exceptions=True))
            except:
                pass

            self.loop.close()

    # ------------------------------------------------------
    async def _start_async(self):
        # IMPORTANT: DO NOT USE "async with"
        self.server = await websockets.serve(self._handler, self.host, self.port)
        print(f"WS server started at ws://{self.host}:{self.port}")

        # Start broadcaster
        asyncio.create_task(self._broadcaster())

        # Wait for stop signal
        await self.stop_event.wait()

        # Shutdown sequence
        print("WS shutting down...")

        # Close all client connections
        for ws in list(self.clients):
            try:
                await ws.close()
            except:
                pass

        # Close listener socket
        self.server.close()
        await self.server.wait_closed()

    # ------------------------------------------------------
    async def _handler(self, ws):
        print("Client connected")
        self.clients.add(ws)
        print("✔ Web client connected")

        try:
            async for msg in ws:
                try:
                    print("❌❌❌❌msg::::::::",msg)
                    data = json.loads(msg)
                    print("📩 Received from browser:", data)

                    # Forward to Tkinter callback if registered
                    if self.on_message_callback:
                        self.on_message_callback(data,self.port)
                except Exception as e:
                    print("❌ Failed to decode message:", e)
                    traceback.print_exc()
        except:
            pass
        finally:
            print("Client disconnected")
            self.clients.discard(ws)
            print("❌ Web client disconnected")

    # ------------------------------------------------------
    async def _broadcaster(self):
        while not self.stop_event.is_set():
            try:
                msg = self.out_q.get_nowait()
            except queue.Empty:
                await asyncio.sleep(0.05)
                continue

            for ws in list(self.clients):
                try:
                    await ws.send(json.dumps(msg))
                except:
                    self.clients.discard(ws)

    # ------------------------------------------------------
    def send(self, msg: dict):
        self.out_q.put(msg)

    # ------------------------------------------------------
    def stop(self):

        if not self.loop:
            return

        def _shutdown():
            self.stop_event.set()

        self.loop.call_soon_threadsafe(_shutdown)

        # Allow shutdown to run
        self.thread.join(timeout=1)