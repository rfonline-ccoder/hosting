#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for Game Hosting Panel
Tests all authentication, server management, billing, and admin functionality
"""
import requests
import sys
import json
from datetime import datetime
import time

class GameHostingAPITester:
    def __init__(self, base_url="https://game-host-win.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.admin_token = None
        self.user_token = None
        self.test_user_id = None
        self.test_server_id = None
        self.tests_run = 0
        self.tests_passed = 0
        
        print(f"🧪 Game Hosting Panel API Tester")
        print(f"📡 Testing against: {self.base_url}")
        print("=" * 50)

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None, is_websocket=False):
        """Run a single API test with comprehensive error handling"""
        url = f"{self.api_url}/{endpoint.lstrip('/')}"
        test_headers = {'Content-Type': 'application/json'}
        
        if headers:
            test_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 [{self.tests_run}] Testing: {name}")
        print(f"   {method} {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=test_headers, timeout=10)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=test_headers, timeout=10)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=test_headers, timeout=10)
            elif method == 'DELETE':
                response = requests.delete(url, headers=test_headers, timeout=10)

            success = response.status_code == expected_status
            
            if success:
                self.tests_passed += 1
                print(f"   ✅ PASSED - Status: {response.status_code}")
                try:
                    return success, response.json() if response.content else {}
                except json.JSONDecodeError:
                    return success, {}
            else:
                print(f"   ❌ FAILED - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json() if response.content else {}
                    if 'detail' in error_data:
                        print(f"   📝 Error: {error_data['detail']}")
                except:
                    print(f"   📝 Response: {response.text[:200]}")
                return False, {}

        except requests.exceptions.RequestException as e:
            print(f"   ❌ NETWORK ERROR: {str(e)}")
            return False, {}
        except Exception as e:
            print(f"   ❌ UNEXPECTED ERROR: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test API health endpoint"""
        success, _ = self.run_test(
            "Health Check",
            "GET",
            "/health",
            200
        )
        return success

    def test_admin_login(self):
        """Test admin login with demo credentials"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "/auth/login",
            200,
            data={"email": "admin@gamehost.com", "password": "admin123"}
        )
        if success and 'access_token' in response:
            self.admin_token = response['access_token']
            print(f"   🔑 Admin token acquired")
            return True
        return False

    def test_user_registration(self):
        """Test user registration flow"""
        test_email = f"testuser_{int(time.time())}@test.com"
        success, response = self.run_test(
            "User Registration", 
            "POST",
            "/auth/register",
            200,
            data={"email": test_email, "password": "testpass123"}
        )
        if success and 'access_token' in response:
            self.user_token = response['access_token']
            print(f"   👤 User registered: {test_email}")
            return True
        return False

    def test_get_current_user(self):
        """Test getting current user profile"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        success, response = self.run_test(
            "Get Current User Profile",
            "GET", 
            "/users/me",
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and 'id' in response:
            self.test_user_id = response['id']
            print(f"   👤 User ID: {self.test_user_id}, Balance: ${response.get('balance', 0)}")
        return success

    def test_dashboard_stats(self):
        """Test dashboard statistics endpoint"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        success, response = self.run_test(
            "Dashboard Statistics",
            "GET",
            "/users/dashboard", 
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   📊 Stats - Servers: {response.get('total_servers', 0)}, Running: {response.get('running_servers', 0)}, Balance: ${response.get('total_balance', 0)}")
        return success

    def test_create_minecraft_server(self):
        """Test creating a Minecraft server"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        server_data = {
            "name": f"test-minecraft-{int(time.time())}",
            "game_type": "minecraft",
            "port": 25565 + (int(time.time()) % 1000),  # Unique port
            "ram_limit": 2048,
            "cpu_limit": 50
        }
        
        success, response = self.run_test(
            "Create Minecraft Server",
            "POST",
            "/servers",
            200,
            data=server_data,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and 'id' in response:
            self.test_server_id = response['id']
            print(f"   🎮 Server created - ID: {self.test_server_id}, Port: {response.get('port')}, Cost: ${response.get('price_per_day')}/day")
            return True
        return False

    def test_create_cs2_server(self):
        """Test creating a CS2 server"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        server_data = {
            "name": f"test-cs2-{int(time.time())}",
            "game_type": "cs2",
            "port": 27015 + (int(time.time()) % 1000),  # Unique port
            "ram_limit": 4096,
            "cpu_limit": 75
        }
        
        success, response = self.run_test(
            "Create CS2 Server",
            "POST",
            "/servers",
            200,
            data=server_data,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and 'id' in response:
            print(f"   🎯 CS2 Server created - ID: {response['id']}, Port: {response.get('port')}")
            return True
        return False

    def test_list_servers(self):
        """Test listing user servers"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        success, response = self.run_test(
            "List User Servers",
            "GET",
            "/servers",
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and isinstance(response, list):
            print(f"   🖥️ Found {len(response)} servers")
            for server in response[:3]:  # Show first 3
                print(f"      - {server.get('name')} ({server.get('game_type')}) - {server.get('status')}")
        return success

    def test_start_server(self):
        """Test starting a server"""
        if not self.user_token or not self.test_server_id:
            print("   ⚠️ SKIPPED - No server to start")
            return False
            
        success, response = self.run_test(
            "Start Server",
            "POST", 
            f"/servers/{self.test_server_id}/action",
            200,
            data={"action": "start"},
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   🚀 Server status: {response.get('status')}, PID: {response.get('pid')}")
        return success

    def test_stop_server(self):
        """Test stopping a server"""
        if not self.user_token or not self.test_server_id:
            print("   ⚠️ SKIPPED - No server to stop")
            return False
            
        success, response = self.run_test(
            "Stop Server",
            "POST",
            f"/servers/{self.test_server_id}/action", 
            200,
            data={"action": "stop"},
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   🛑 Server status: {response.get('status')}")
        return success

    def test_restart_server(self):
        """Test restarting a server"""
        if not self.user_token or not self.test_server_id:
            print("   ⚠️ SKIPPED - No server to restart")
            return False
            
        success, response = self.run_test(
            "Restart Server",
            "POST",
            f"/servers/{self.test_server_id}/action",
            200,
            data={"action": "restart"},
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   🔄 Server status: {response.get('status')}")
        return success

    def test_server_logs(self):
        """Test fetching server logs"""
        if not self.user_token or not self.test_server_id:
            print("   ⚠️ SKIPPED - No server for logs")
            return False
            
        success, response = self.run_test(
            "Get Server Logs",
            "GET",
            f"/servers/{self.test_server_id}/logs",
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and 'logs' in response:
            logs = response['logs']
            print(f"   📜 Retrieved {len(logs)} log entries")
            if logs:
                print(f"      Latest: {logs[-1][:100]}...")
        return success

    def test_mock_deposit(self):
        """Test mock deposit functionality"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")
            return False
            
        deposit_data = {
            "amount": 50.0,
            "card_number": "4242424242424242"
        }
        
        success, response = self.run_test(
            "Mock Deposit",
            "POST",
            "/billing/deposit",
            200,
            data=deposit_data,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   💰 Deposit successful - New balance: ${response.get('new_balance')}, Invoice: #{response.get('invoice_id')}")
        return success

    def test_list_invoices(self):
        """Test listing user invoices"""
        if not self.user_token:
            print("   ⚠️ SKIPPED - No user token available")  
            return False
            
        success, response = self.run_test(
            "List User Invoices",
            "GET",
            "/billing/invoices",
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success and isinstance(response, list):
            print(f"   🧾 Found {len(response)} invoices")
            for invoice in response[:3]:  # Show first 3
                print(f"      - #{invoice.get('id')}: {invoice.get('type')} ${invoice.get('amount')} - {invoice.get('description', 'No description')}")
        return success

    def test_admin_stats(self):
        """Test admin statistics"""
        if not self.admin_token:
            print("   ⚠️ SKIPPED - No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin Statistics",
            "GET",
            "/admin/stats",
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        if success:
            print(f"   📈 Admin Stats - Users: {response.get('total_users')}, Servers: {response.get('total_servers')}, Revenue: ${response.get('total_revenue', 0)}")
        return success

    def test_admin_list_users(self):
        """Test admin user listing"""
        if not self.admin_token:
            print("   ⚠️ SKIPPED - No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin List Users",
            "GET", 
            "/admin/users",
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        if success and isinstance(response, list):
            print(f"   👥 Found {len(response)} total users")
            active_users = sum(1 for u in response if not u.get('is_blocked'))
            print(f"      Active: {active_users}, Blocked: {len(response) - active_users}")
        return success

    def test_admin_list_servers(self):
        """Test admin server listing"""
        if not self.admin_token:
            print("   ⚠️ SKIPPED - No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin List All Servers",
            "GET",
            "/admin/servers", 
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        if success and isinstance(response, list):
            print(f"   🖥️ Found {len(response)} total servers")
            running = sum(1 for s in response if s.get('status') == 'running')
            print(f"      Running: {running}, Stopped: {len(response) - running}")
        return success

    def test_admin_list_invoices(self):
        """Test admin invoice listing"""
        if not self.admin_token:
            print("   ⚠️ SKIPPED - No admin token available")
            return False
            
        success, response = self.run_test(
            "Admin List All Invoices",
            "GET",
            "/admin/invoices",
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        if success and isinstance(response, list):
            print(f"   🧾 Found {len(response)} total invoices")
            deposits = sum(1 for i in response if i.get('type') == 'deposit')
            charges = sum(1 for i in response if i.get('type') == 'charge')
            print(f"      Deposits: {deposits}, Charges: {charges}")
        return success

    def test_user_block_unblock(self):
        """Test user block/unblock functionality"""
        if not self.admin_token or not self.test_user_id:
            print("   ⚠️ SKIPPED - No admin access or test user")
            return False
        
        # Block user
        block_success, _ = self.run_test(
            "Block User",
            "PUT",
            f"/admin/users/{self.test_user_id}",
            200,
            data={"is_blocked": True},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        
        if not block_success:
            return False
            
        # Unblock user
        unblock_success, _ = self.run_test(
            "Unblock User", 
            "PUT",
            f"/admin/users/{self.test_user_id}",
            200,
            data={"is_blocked": False},
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        
        if block_success and unblock_success:
            print("   🔓 User block/unblock cycle completed successfully")
            return True
        return False

    def test_delete_server(self):
        """Test server deletion"""
        if not self.user_token or not self.test_server_id:
            print("   ⚠️ SKIPPED - No server to delete")
            return False
            
        success, _ = self.run_test(
            "Delete Test Server",
            "DELETE",
            f"/servers/{self.test_server_id}",
            200,
            headers={"Authorization": f"Bearer {self.user_token}"}
        )
        if success:
            print(f"   🗑️ Server {self.test_server_id} deleted")
        return success

    def run_all_tests(self):
        """Execute comprehensive test suite"""
        print("\n🚀 Starting Comprehensive API Test Suite...")
        print(f"⏰ Test started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        
        # Core functionality tests
        test_methods = [
            self.test_health_check,
            self.test_admin_login,
            self.test_user_registration,
            self.test_get_current_user,
            self.test_dashboard_stats,
            self.test_create_minecraft_server,
            self.test_create_cs2_server,
            self.test_list_servers,
            self.test_start_server,
            self.test_stop_server,
            self.test_restart_server,
            self.test_server_logs,
            self.test_mock_deposit,
            self.test_list_invoices,
            self.test_admin_stats,
            self.test_admin_list_users,
            self.test_admin_list_servers,
            self.test_admin_list_invoices,
            self.test_user_block_unblock,
            self.test_delete_server
        ]
        
        print(f"\n📋 Executing {len(test_methods)} test scenarios...")
        
        for test_method in test_methods:
            try:
                test_method()
                time.sleep(0.5)  # Brief pause between tests
            except Exception as e:
                print(f"   ❌ CRITICAL ERROR in {test_method.__name__}: {str(e)}")
                self.tests_run += 1
        
        # Final results
        self.print_results()
        return self.tests_passed == self.tests_run

    def print_results(self):
        """Print comprehensive test results"""
        print("\n" + "=" * 60)
        print("🏁 FINAL TEST RESULTS")
        print("=" * 60)
        print(f"✅ Tests Passed: {self.tests_passed}")
        print(f"❌ Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"📊 Total Tests: {self.tests_run}")
        
        if self.tests_run > 0:
            success_rate = (self.tests_passed / self.tests_run) * 100
            print(f"📈 Success Rate: {success_rate:.1f}%")
            
            if success_rate >= 90:
                print("🎉 EXCELLENT - Backend is working very well!")
            elif success_rate >= 75:
                print("✅ GOOD - Backend is working with minor issues")
            elif success_rate >= 50:
                print("⚠️  CONCERNS - Backend has significant issues")
            else:
                print("🚨 CRITICAL - Backend has major problems")
        
        print(f"⏰ Test completed at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
        print("=" * 60)

def main():
    """Main test execution"""
    tester = GameHostingAPITester()
    
    try:
        success = tester.run_all_tests()
        return 0 if success else 1
    except KeyboardInterrupt:
        print("\n⏹️  Test execution interrupted by user")
        return 1
    except Exception as e:
        print(f"\n🚨 FATAL ERROR: {str(e)}")
        return 1

if __name__ == "__main__":
    sys.exit(main())