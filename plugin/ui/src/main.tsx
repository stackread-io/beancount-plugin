// Entry point of the app "Haushaltsbuch" (index.html). See src/mount.tsx for the EUI pages.
// The built page reads the book of the MCP server over HTTP (ADR 0010). `npm run dev` has no MCP
// server: it shows the demo data.
import { App } from './app/App';
import { demoSource } from './data/demoSource';
import { httpSource } from './data/httpSource';
import { mount } from './mount';

mount(<App source={import.meta.env.DEV ? demoSource : httpSource} />);
