// workers/worker.cpp
// Build (x64):
//   • Linux/macOS:  g++ worker.cpp -O2 -std=c++17 -o worker
//   • Windows:      cl /nologo /EHsc /O2 worker.cpp /Fe:worker.exe
//
// Flags recognised (order independent):
//   --force-fail          -> always exit(1)
//   --flaky               -> 50% chance to fail *once*, succeed on retry
//   --sleep <milliseconds>-> sleep exactly N ms instead of random 0.5-4 s
//
// The program prints a single line so the parent can log it if desired.

#include <chrono>
#include <iostream>
#include <random>
#include <string>
#include <thread>
#include <vector>
#include <cstdlib>   // std::atoi

// ── helpers ─────────────────────────────────────────────────────────────
bool hasFlag(int argc, char* argv[], const std::string& flag) {
    for (int i = 1; i < argc; ++i)
        if (std::string(argv[i]) == flag)
            return true;
    return false;
}

int findFlag(int argc, char* argv[], const std::string& flag) {
    for (int i = 1; i < argc - 1; ++i)
        if (std::string(argv[i]) == flag)
            return i;
    return -1;
}

// ── main ────────────────────────────────────────────────────────────────
int main(int argc, char* argv[]) {
    // Log the incoming arguments (one line, safe for parent parsing)
    std::cout << "[C++] Job started with " << argc - 1 << " args";
    for (int i = 1; i < argc; ++i) std::cout << " \"" << argv[i] << "\"";
    std::cout << std::endl;

    // ─ sleep phase
    int sleepMs = 0;
    int sleepIdx = findFlag(argc, argv, "--sleep");
    if (sleepIdx > 0) {
        sleepMs = std::atoi(argv[sleepIdx + 1]);
    } else {
        std::mt19937 rng{std::random_device{}()};
        std::uniform_int_distribution<int> dist(500, 4000);
        sleepMs = dist(rng);
    }
    std::this_thread::sleep_for(std::chrono::milliseconds(sleepMs));

    // ─ exit logic
    if (hasFlag(argc, argv, "--force-fail"))
        return 1;

    if (hasFlag(argc, argv, "--flaky")) {
        // Fail randomly ~50 % of the time
        static std::mt19937 rng{std::random_device{}()};
        if (std::uniform_int_distribution<int>(0, 1)(rng) == 1)
            return 1;
    }

    // Default random outcome (25 % fail, 75 % succeed)
    std::mt19937 rng{std::random_device{}()};
    return std::uniform_int_distribution<int>(0, 3)(rng) == 0 ? 1 : 0;
}
