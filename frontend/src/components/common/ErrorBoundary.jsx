import { Component } from "react";
import ErrorScreen from "./ErrorScreen";

const CHUNK = /Loading chunk|ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed/i;

// Catches render crashes. After a new deploy, an old tab can miss a code file: reload once to fetch the new version.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error) {
    if (CHUNK.test(String(error?.message || error)) && !sessionStorage.getItem("hu_chunk_reload")) {
      sessionStorage.setItem("hu_chunk_reload", "1");
      window.location.reload();
    }
  }

  render() {
    return this.state.failed ? <ErrorScreen kind="crash" standalone={this.props.standalone} /> : this.props.children;
  }
}
