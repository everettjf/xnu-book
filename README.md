# XNU 源码导读

[在线阅读](https://everettjf.github.io/xnu-book/) · [Apple XNU 源码](https://github.com/apple-oss-distributions/xnu/tree/xnu-12377.1.9)

这是一份中文导读。它从 Mach、BSD 和 IOKit 的目录结构讲起，通过 ARM64 上的 `getpid()` 路径解读用户态封装、异常入口和系统调用分派，并提供虚拟内存、调度、Mach IPC、启动与驱动匹配的源码入口。

进阶章节见 [源码细读](docs/deep-dive.html)，包括 ARM64 返回寄存器与 PID 缓存、`proc` 和 `task` 的内存布局，以及页故障和写时复制。

## 本地预览

在仓库根目录运行：

```sh
python3 -m http.server 8000 --directory docs
```

打开 <http://localhost:8000/>。GitHub Pages 从 `main` 分支的 `docs/` 目录发布，网页直接使用该目录里的 HTML、CSS 和 JavaScript。

源码链接固定到 Apple 的 `xnu-12377.1.9`。网页中的代码片段来自该版本，适用上游源码中的许可条款。详见 [Apple XNU 许可文件](https://github.com/apple-oss-distributions/xnu/blob/xnu-12377.1.9/APPLE_LICENSE)。
