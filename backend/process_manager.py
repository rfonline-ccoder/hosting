"""
Mock Process Manager for Game Servers
In production on Windows, this would use child_process.spawn() equivalent
For demo purposes, this simulates server processes
"""
import asyncio
import random
import logging
from typing import Dict, Optional, Callable, List
from datetime import datetime, timezone
from dataclasses import dataclass, field

logger = logging.getLogger(__name__)

@dataclass
class MockProcess:
    server_id: int
    game_type: str
    port: int
    ram_limit: int
    pid: int
    status: str = "running"
    start_time: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    logs: List[str] = field(default_factory=list)

class ProcessManager:
    """
    Mock Process Manager that simulates game server processes.
    In real Windows environment, this would use subprocess.Popen or similar.
    """
    
    def __init__(self):
        self.processes: Dict[int, MockProcess] = {}
        self.log_callbacks: Dict[int, List[Callable]] = {}
        self._running = True
        
    def _generate_pid(self) -> int:
        return random.randint(10000, 99999)
    
    def _get_spawn_command(self, game_type: str, port: int, ram_limit: int) -> str:
        """Returns the command that would be used to spawn the server"""
        if game_type == "minecraft":
            return f'java -Xmx{ram_limit}M -Xms{ram_limit // 2}M -jar server.jar --port {port} nogui'
        elif game_type == "cs2":
            return f'srcds.exe -game cs2 -console -port {port} +maxplayers 32'
        else:
            return f'custom_server.exe --port {port} --memory {ram_limit}'
    
    async def start_server(self, server_id: int, game_type: str, port: int, ram_limit: int) -> Optional[int]:
        """Start a mock game server process"""
        if server_id in self.processes:
            logger.warning(f"Server {server_id} is already running")
            return self.processes[server_id].pid
        
        pid = self._generate_pid()
        command = self._get_spawn_command(game_type, port, ram_limit)
        
        process = MockProcess(
            server_id=server_id,
            game_type=game_type,
            port=port,
            ram_limit=ram_limit,
            pid=pid
        )
        
        # Simulate startup logs
        startup_logs = self._generate_startup_logs(game_type, port, ram_limit)
        process.logs.extend(startup_logs)
        
        self.processes[server_id] = process
        
        # Notify log subscribers
        await self._emit_logs(server_id, startup_logs)
        
        logger.info(f"Started server {server_id} with PID {pid}: {command}")
        return pid
    
    async def stop_server(self, server_id: int) -> bool:
        """Stop a mock game server process"""
        if server_id not in self.processes:
            logger.warning(f"Server {server_id} is not running")
            return False
        
        process = self.processes[server_id]
        shutdown_logs = [
            f"[{datetime.now(timezone.utc).isoformat()}] Received shutdown signal",
            f"[{datetime.now(timezone.utc).isoformat()}] Saving world...",
            f"[{datetime.now(timezone.utc).isoformat()}] Disconnecting players...",
            f"[{datetime.now(timezone.utc).isoformat()}] Server stopped gracefully"
        ]
        
        await self._emit_logs(server_id, shutdown_logs)
        
        del self.processes[server_id]
        logger.info(f"Stopped server {server_id}")
        return True
    
    async def restart_server(self, server_id: int, game_type: str, port: int, ram_limit: int) -> Optional[int]:
        """Restart a game server"""
        await self.stop_server(server_id)
        await asyncio.sleep(0.5)  # Small delay between stop and start
        return await self.start_server(server_id, game_type, port, ram_limit)
    
    def is_running(self, server_id: int) -> bool:
        """Check if a server process is running"""
        return server_id in self.processes
    
    def get_pid(self, server_id: int) -> Optional[int]:
        """Get the PID of a running server"""
        if server_id in self.processes:
            return self.processes[server_id].pid
        return None
    
    def get_logs(self, server_id: int, limit: int = 100) -> List[str]:
        """Get recent logs for a server"""
        if server_id in self.processes:
            return self.processes[server_id].logs[-limit:]
        return []
    
    def subscribe_logs(self, server_id: int, callback: Callable):
        """Subscribe to log updates for a server"""
        if server_id not in self.log_callbacks:
            self.log_callbacks[server_id] = []
        self.log_callbacks[server_id].append(callback)
    
    def unsubscribe_logs(self, server_id: int, callback: Callable):
        """Unsubscribe from log updates"""
        if server_id in self.log_callbacks:
            try:
                self.log_callbacks[server_id].remove(callback)
            except ValueError:
                pass
    
    async def _emit_logs(self, server_id: int, logs: List[str]):
        """Emit logs to all subscribers"""
        if server_id in self.log_callbacks:
            for callback in self.log_callbacks[server_id]:
                try:
                    await callback(logs)
                except Exception as e:
                    logger.error(f"Error emitting logs: {e}")
    
    def _generate_startup_logs(self, game_type: str, port: int, ram_limit: int) -> List[str]:
        """Generate mock startup logs based on game type"""
        timestamp = datetime.now(timezone.utc).isoformat()
        
        if game_type == "minecraft":
            return [
                f"[{timestamp}] Starting Minecraft server...",
                f"[{timestamp}] Java version: 17.0.2",
                f"[{timestamp}] Allocating {ram_limit}MB RAM",
                f"[{timestamp}] Loading server.properties",
                f"[{timestamp}] Loading world 'world'",
                f"[{timestamp}] Preparing spawn area: 0%",
                f"[{timestamp}] Preparing spawn area: 50%",
                f"[{timestamp}] Preparing spawn area: 100%",
                f"[{timestamp}] Done! Server started on port {port}",
                f"[{timestamp}] Server is ready to accept connections"
            ]
        elif game_type == "cs2":
            return [
                f"[{timestamp}] Starting CS2 Dedicated Server...",
                f"[{timestamp}] Loading srcds.exe",
                f"[{timestamp}] Allocating {ram_limit}MB RAM",
                f"[{timestamp}] Initializing Steam API",
                f"[{timestamp}] Loading game configuration",
                f"[{timestamp}] Map: de_dust2",
                f"[{timestamp}] VAC secure mode: enabled",
                f"[{timestamp}] Server listening on port {port}",
                f"[{timestamp}] Ready to accept players (32 slots)"
            ]
        else:
            return [
                f"[{timestamp}] Starting custom server...",
                f"[{timestamp}] Allocating {ram_limit}MB RAM",
                f"[{timestamp}] Loading configuration",
                f"[{timestamp}] Server started on port {port}"
            ]
    
    async def generate_mock_activity(self, server_id: int):
        """Generate mock server activity logs periodically"""
        while server_id in self.processes and self._running:
            await asyncio.sleep(random.uniform(5, 15))
            
            if server_id not in self.processes:
                break
                
            process = self.processes[server_id]
            timestamp = datetime.now(timezone.utc).isoformat()
            
            activity_logs = []
            if process.game_type == "minecraft":
                activities = [
                    f"[{timestamp}] Server tick: 20 TPS",
                    f"[{timestamp}] Memory usage: {random.randint(300, process.ram_limit)}MB",
                    f"[{timestamp}] Players online: {random.randint(0, 10)}/20",
                    f"[{timestamp}] World autosave complete",
                    f"[{timestamp}] Chunk loaded at ({random.randint(-1000, 1000)}, {random.randint(-1000, 1000)})"
                ]
            elif process.game_type == "cs2":
                activities = [
                    f"[{timestamp}] Server var: {random.uniform(0.5, 2.0):.2f}ms",
                    f"[{timestamp}] Players: {random.randint(0, 32)}/32",
                    f"[{timestamp}] Round started",
                    f"[{timestamp}] Map rotation check",
                    f"[{timestamp}] Tickrate: 128"
                ]
            else:
                activities = [
                    f"[{timestamp}] Heartbeat sent",
                    f"[{timestamp}] Memory: {random.randint(100, process.ram_limit)}MB",
                    f"[{timestamp}] Connections: {random.randint(0, 20)}"
                ]
            
            log = random.choice(activities)
            activity_logs.append(log)
            process.logs.append(log)
            
            # Keep only last 500 logs
            if len(process.logs) > 500:
                process.logs = process.logs[-500:]
            
            await self._emit_logs(server_id, activity_logs)

# Global instance
process_manager = ProcessManager()
