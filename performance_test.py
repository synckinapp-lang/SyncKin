#!/usr/bin/env python3
"""
Performance test for neurokind-app GET endpoints.
Tests against preview, caddy, and cloudflare backend providers.
"""

import requests
import time
import json
from datetime import datetime
from typing import Dict, List, Optional
import sys


class PerformanceTester:
    def __init__(self):
        self.urls = {
            "preview": "https://neurokind-app.preview.emergentagent.com",
            "caddy": "https://neurokind-app.emergent.host",
            "cloudflare": "https://neurokind-app.emergent.host",
        }
        
        # All GET routes discovered from server.py
        self.get_routes = [
            # Root endpoint
            ("/api/", "Health Check"),
            
            # Quiz endpoints
            ("/api/quiz/questions", "Quiz Questions"),
            
            # Auth endpoints (public)
            ("/api/auth/me", "Get Current User"),
            
            # User endpoints
            ("/api/users/maya", "Get User Profile"),
            
            # Posts endpoints
            ("/api/posts/feed", "Posts Feed"),
            ("/api/posts/by/maya", "Posts by User"),
            ("/api/posts/{post_id}/comments", "List Post Comments"),
            
            # Groups endpoints
            ("/api/groups", "List Groups"),
            ("/api/groups/{group_id}", "Get Group"),
            ("/api/groups/{group_id}/posts", "Group Posts"),
            
            # Stores endpoints
            ("/api/stores", "List Stores"),
            ("/api/stores/mine", "Get My Store"),
            ("/api/stores/by-user/maya", "Store by User"),
            ("/api/stores/{store_id}", "Get Store"),
            ("/api/stores/{store_id}/products", "List Products"),
            
            # Products endpoints
            ("/api/products/{product_id}", "Get Product"),
            
            # Events endpoints
            ("/api/events", "List Events"),
            ("/api/events/by/maya", "Events by User"),
            ("/api/events/{event_id}", "Get Event"),
            ("/api/events/{event_id}/rsvps", "List Event RSVPs"),
        ]
        
        self.results = []

    def test_endpoint(self, provider_name: str, base_url: str, route: str, 
                     description: str, iterations: int = 10) -> Optional[Dict]:
        """Test a single endpoint and measure latency."""
        
        # Skip routes with path parameters or auth requirements
        skip_keywords = ["{", "mine"]
        if any(keyword in route for keyword in skip_keywords):
            return None
        
        latencies = []
        errors = 0
        
        full_url = base_url + route
        
        for attempt in range(iterations):
            try:
                start = time.time()
                response = requests.get(
                    full_url,
                    timeout=15,
                    verify=True,
                    allow_redirects=True
                )
                latency_ms = (time.time() - start) * 1000
                
                # Accept any response that isn't a server error
                if response.status_code < 500:
                    latencies.append(latency_ms)
                else:
                    errors += 1
            except requests.exceptions.Timeout:
                errors += 1
            except requests.exceptions.ConnectionError:
                errors += 1
            except Exception as e:
                errors += 1
        
        if not latencies:
            return None
        
        return {
            "provider": provider_name,
            "latencyInMs": round(sum(latencies) / len(latencies), 2),
            "minLatencyInMs": round(min(latencies), 2),
            "maxLatencyInMs": round(max(latencies), 2),
        }

    def run(self) -> Dict:
        """Run all performance tests."""
        print("=" * 70)
        print("Performance Testing - neurokind-app GET Routes")
        print("=" * 70)
        print(f"Preview URL:   {self.urls['preview']}")
        print(f"Caddy URL:     {self.urls['caddy']}")
        print(f"Cloudflare URL: {self.urls['cloudflare']}")
        print("=" * 70)
        print()
        
        route_count = 0
        
        for route, description in self.get_routes:
            # Skip routes with parameters or requiring authentication
            skip_keywords = ["{", "mine"]
            if any(keyword in route for keyword in skip_keywords):
                continue
            
            route_count += 1
            print(f"[{route_count:2d}] Testing: {description:40s} - {route}")
            
            backend_results = []
            
            for provider_name, base_url in self.urls.items():
                result = self.test_endpoint(
                    provider_name, base_url, route, description, iterations=10
                )
                
                if result:
                    backend_results.append(result)
                    print(f"      {provider_name:12s} - avg: {result['latencyInMs']:8.2f}ms, " +
                          f"min: {result['minLatencyInMs']:8.2f}ms, " +
                          f"max: {result['maxLatencyInMs']:8.2f}ms")
                else:
                    print(f"      {provider_name:12s} - FAILED")
            
            if backend_results:
                self.results.append({
                    "description": description,
                    "iterations": 10,
                    "route": route,
                    "backend_perf_result": backend_results
                })
            print()
        
        # Generate output
        output = {
            "appName": "neurokind-app",
            "testDate": datetime.now().isoformat(),
            "previewUrl": self.urls["preview"],
            "deployedUrl": self.urls["caddy"],
            "result": self.results
        }
        
        print("=" * 70)
        print("Summary")
        print("=" * 70)
        print(f"Total routes tested: {len(self.results)}")
        print()
        
        return output


def main():
    tester = PerformanceTester()
    output = tester.run()
    
    # Print JSON output
    print("=" * 70)
    print("JSON Output:")
    print("=" * 70)
    json_output = json.dumps(output, indent=2)
    print(json_output)
    
    # Save to file
    with open("/app/performance_results.json", "w") as f:
        json.dump(output, f, indent=2)
    
    print("\nResults saved to /app/performance_results.json")
    
    return output


if __name__ == "__main__":
    main()
