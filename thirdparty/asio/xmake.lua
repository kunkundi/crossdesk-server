-- Isolate the signaling transport headers from the stock Asio package cache.
package("crossdesk-asio")
    set_kind("library", {headeronly = true})
    set_homepage("https://think-async.com/Asio/")
    set_description("Standalone Asio with bounded signaling TLS buffers")
    set_license("BSL-1.0")
    add_urls("https://codeload.github.com/chriskohlhoff/asio/tar.gz/refs/tags/asio-1-32-0",
             {filename = "asio-1-32-0.tar.gz"})
    add_versions("1.32.0", "f1b94b80eeb00bb63a3c8cef5047d4e409df4d8a3fe502305976965827d95672")
    add_patches("1.32.0", path.join(os.scriptdir(), "signaling-tls-buffers.patch"),
                "6913429b88802be65f60492cd359b442f858a922ada6cf957d33c57b9b2e4f98")

    if is_plat("mingw") then
        add_syslinks("ws2_32", "bcrypt")
    end

    on_install(function (package)
        os.cp("asio/include/asio.hpp", package:installdir("include"))
        os.cp("asio/include/asio", package:installdir("include"))
    end)
