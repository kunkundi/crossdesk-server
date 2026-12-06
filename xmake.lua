set_project("crossdesk_server")

add_rules("mode.release", "mode.debug")
set_languages("c++17")

add_rules("mode.release", "mode.debug")

add_requires("nlohmann_json 3.11.3", "spdlog 1.14.1", "sqlite3 3.49.0", "crossdesk-websocketpp 0.8.2")
add_requires("openssl3 3.3.2", {system = false})

add_defines("ASIO_STANDALONE", "ASIO_HAS_STD_TYPE_TRAITS",
    "ASIO_HAS_STD_SHARED_PTR", "ASIO_HAS_STD_ADDRESSOF", "ASIO_HAS_STD_ATOMIC",
    "ASIO_HAS_STD_CHRONO", "ASIO_HAS_CSTDINT", "ASIO_HAS_STD_ARRAY",
    "ASIO_HAS_STD_SYSTEM_ERROR", "SIGNAL_LOGGER")

if is_os("windows") then
    add_defines("_WEBSOCKETPP_CPP11_INTERNAL_", "NOMINMAX")
    add_cxxflags("/utf-8", {tools = "cl"})
    add_links("ws2_32", "Bcrypt")
elseif is_os("linux") then 
    add_links("pthread")
    set_config("cxxflags", "-fPIC")
end

add_packages("spdlog", "crossdesk-websocketpp", "openssl3", "sqlite3", "nlohmann_json")

includes("thirdparty")

target("log")
    set_kind("object")
    add_files("src/log/log.cpp")
    add_includedirs("src/log", {public = true})

target("common")
    set_kind("headeronly")
    add_includedirs("src/common", {public = true})

target("device_db_manager")
    set_kind("object")
    add_deps("log", "common")
    add_files("src/device_db_manager/*.cpp")
    add_includedirs("src/device_db_manager", {public = true})

target("transmission")
    set_kind("object")
    add_deps("log", "common")
    add_files("src/transmission_manager.cpp")
    add_includedirs("src", {public = true})

target("notification")
    set_kind("object")
    add_files("src/notification/*.cpp")
    add_includedirs("src/notification", {public = true})

target("admin")
    set_kind("object")
    add_deps("log", "transmission", "presence", "device_db_manager", "notification")
    add_files("src/admin/*.cpp")
    add_includedirs("src/admin", "src", "src/device_db_manager", "src/log", {public = true})
    on_load(function (target)
        local version = os.getenv("GITHUB_REF_TYPE") == "tag" and os.getenv("GITHUB_REF_NAME")
        if not version or version == "" then
            local output = try {function ()
                return os.iorunv("git",
                    {"describe", "--tags", "--match", "v[0-9]*", "--always", "--dirty"},
                    {curdir = os.projectdir()})
            end}
            version = output and output:trim() or "dev"
        end
        target:add("defines", 'CROSSDESK_SERVER_VERSION="' .. version:gsub("[^%w%.%+%-%_]", "_") .. '"')
    end)

target("negotiation")
    set_kind("object")
    add_deps("log", "transmission", "device_db_manager")
    add_files("src/signal_negotiation.cpp", "src/device_login.cpp", "src/device_auth_limiter.cpp", "src/turn_credentials.cpp", "src/ice_server_config_issuer.cpp", "src/session_recovery.cpp", "src/server_access_config.cpp")
    add_includedirs("src", {public = true})

target("presence")
    set_kind("object")
    add_deps("log", "common", "negotiation")
    add_files("src/presence_manager.cpp")

target("server")
    set_kind("object")
    add_deps("log", "common", "negotiation", "presence", "admin", "notification")
    add_files("src/signal_server.cpp", "src/signal_admin_listener.cpp", "src/resource_monitor.cpp")

target("crossdesk_server")
    set_kind("binary")
    add_deps("log", "common", "server")
    add_files("src/main.cpp")

target("presence_manager_test")
    set_kind("binary")
    set_default(false)
    add_deps("presence")
    add_files("tests/presence_manager_test.cpp")
    add_includedirs("src", "src/device_db_manager", "src/log")

target("device_retention_test")
    set_kind("binary")
    set_default(false)
    add_deps("device_db_manager")
    add_files("tests/device_retention_test.cpp")
    add_includedirs("src/device_db_manager", "src/log")

target("transmission_manager_test")
    set_kind("binary")
    set_default(false)
    add_deps("transmission")
    add_files("tests/transmission_manager_test.cpp")
    add_includedirs("src", "src/log")

target("signal_negotiation_test")
    set_kind("binary")
    set_default(false)
    add_deps("negotiation")
    add_files("tests/signal_negotiation_test.cpp")
    add_includedirs("src", "src/device_db_manager", "src/log")

target("credential_queue_test")
    set_kind("binary")
    set_default(false)
    add_files("tests/credential_queue_test.cpp", "src/device_auth_limiter.cpp")
    add_includedirs("src")

target("credential_server_fixture")
    set_kind("binary")
    set_default(false)
    add_deps("server")
    add_files("tests/credential_server_fixture.cpp")
    add_includedirs("src", "src/log", "src/device_db_manager")

target("turn_credentials_test")
    set_kind("binary")
    set_default(false)
    add_deps("negotiation")
    add_files("tests/turn_credentials_test.cpp")
    add_includedirs("src")

target("admin_auth_test")
    set_kind("binary")
    set_default(false)
    add_deps("admin")
    add_files("tests/admin_auth_test.cpp")
    add_includedirs("src/admin", "src/log")

target("server_access_config_test")
    set_kind("binary")
    set_default(false)
    add_files("tests/server_access_config_test.cpp", "src/server_access_config.cpp")
    add_includedirs("src")

target("admin_controller_test")
    set_kind("binary")
    set_default(false)
    add_deps("admin", "transmission", "device_db_manager", "presence")
    add_files("tests/admin_controller_test.cpp")
    add_includedirs("src", "src/admin", "src/device_db_manager", "src/log")
