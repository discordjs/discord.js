import start from "@tanstack/react-start/server-entry";
import { handle } from "./reference/generate.server";

export default {
  fetch(request: Request) {
    return handle(request, (input) => start.fetch(input));
  },
};
