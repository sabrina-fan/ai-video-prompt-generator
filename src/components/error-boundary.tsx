"use client";

import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.error("页面渲染出错：", error);
  }

  handleReload = () => {
    this.setState({ hasError: false });
    window.location.reload();
  };

  render() {
    return this.state.hasError ? (
      <div
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0B1120",
          color: "#e2e8f0",
          padding: "24px",
          fontFamily: "-apple-system, 'PingFang SC', 'Microsoft YaHei', sans-serif",
        }}
      >
        <div style={{ textAlign: "center", maxWidth: "420px" }}>
          <h1
            style={{
              fontSize: "20px",
              fontWeight: 600,
              color: "#f59e0b",
              marginBottom: "12px",
            }}
          >
            页面打开时出了点小问题
          </h1>
          <p
            style={{
              fontSize: "14px",
              lineHeight: 1.6,
              color: "#94a3b8",
            }}
          >
            可能是当前浏览器版本较旧导致。建议清除缓存后刷新，或换一个较新版本的浏览器重试。
          </p>
          <button
            onClick={this.handleReload}
            style={{
              marginTop: "20px",
              padding: "10px 28px",
              background: "#f59e0b",
              color: "#1e1b0a",
              border: "none",
              borderRadius: "8px",
              fontSize: "14px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            重新加载
          </button>
        </div>
      </div>
    ) : (
      this.props.children
    );
  }
}
