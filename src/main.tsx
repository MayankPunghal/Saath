import { render } from "preact";
import "./styles.css";
import { App } from "./app";
import { load } from "./store";

load();
render(<App />, document.getElementById("app")!);
