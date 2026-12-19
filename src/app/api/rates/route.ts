import { endpoint, parseRates } from '../../billing';

export async function GET() {
  try {
    const response = await fetch(endpoint, {next:{revalidate:900}, signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw Error();
    const data = await response.json();
    parseRates(data);
    return Response.json(data);
  } catch {
    return Response.json({error:'Rates unavailable'}, {status:503});
  }
}
