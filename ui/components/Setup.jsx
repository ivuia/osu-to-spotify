import { Button, Card, CopyButton, Disclosure, TextInput, TextLink } from '@haruhimemoe/ui';
import { useState } from 'react';
import { saveClientId } from '../store.js';

// Os passos numerados como a sequência de círculos de um combo.
function Step({ n, children }) {
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
      <span aria-hidden="true" className="grid size-10 place-items-center rounded-full border-3 border-white bg-h2 font-extrabold text-c1">{n}</span>
      <div className="flex flex-col gap-3 pt-2">{children}</div>
    </li>
  );
}

export function Setup({ server }) {
  const [clientId, setClientId] = useState(server.clientId);
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    const valid = /^[0-9a-f]{32}$/i.test(clientId.trim());
    setError(valid ? '' : 'The Client ID has 32 letters and numbers. Copy it again from the Spotify dashboard.');
    if (valid) saveClientId(clientId.trim());
  };
  const steps = (
    <Card title="Connect your Spotify account" className="flex flex-col gap-4">
      <p className="max-w-prose text-c3">
        Spotify asks each person to create their own app to use the API. It is free, but the account needs Premium. You only do this once.
      </p>
      <ol className="flex flex-col gap-4">
        <Step n={1}>
          <p>Open the <TextLink href="https://developer.spotify.com/dashboard" target="_blank">Spotify developer dashboard</TextLink>, log in and choose <b>Create app</b>.</p>
        </Step>
        <Step n={2}>
          <p>Enter any name and description. Under <b>Redirect URI</b>, paste this address:</p>
          <div className="flex flex-wrap items-center gap-3">
            <code className="rounded-md bg-b6 px-3 py-2 text-c1 text-sm">{server.redirectUri}</code>
            <CopyButton text={server.redirectUri} label="Copy" copiedMessage="Copied." failedMessage="Could not copy. Select the text and copy it." />
          </div>
        </Step>
        <Step n={3}>
          <p>Under APIs, check <b>Web API</b> and save.</p>
        </Step>
        <Step n={4}>
          <p>Copy the app’s <b>Client ID</b> and paste it here. The Client Secret is not needed.</p>
          <form onSubmit={submit} className="flex flex-wrap gap-2">
            <TextInput
              id="client-id" label="Client ID" hideLabel placeholder="Client ID" autoComplete="off" spellCheck={false}
              wrapperClassName="min-w-64 max-w-md flex-1" value={clientId} error={error} onChange={(e) => setClientId(e.target.value)}
            />
            <Button type="submit">Save and connect</Button>
          </form>
        </Step>
      </ol>
    </Card>
  );
  // Quem já configurou só precisa do botão de conectar, no alto da página.
  return server.clientId ? <Disclosure summary="Review the Spotify setup">{steps}</Disclosure> : steps;
}
