# File share

Drop files, send the link, and they stream straight from your browser to the other one. No upload,
no account, no size limit. One HTML file, no build, no dependencies.

## What it does

- Files, multiple files or whole folders, by drag and drop, picker or paste.
- The link comes with a QR code, for getting things onto a phone.
- The other side picks what to save, or saves everything at once. In Chrome and Edge, folders keep
  their structure.
- If the connection drops, it reconnects and the download continues where it stopped.
- Several people can download from the same link at the same time.
- Big files are written to disk as they arrive instead of filling up memory, in browsers that
  allow it.
- Both sides see progress, speed and time left. You can add or remove files while the link is live.

The sender's tab has to stay open. Closing it ends the link for good.

## How it works

1. The link has a random 128 bit secret after the `#`. Browsers never send that part to a server.
2. Both sides derive a room name and an AES-256-GCM key from it (HKDF), and use them to swap the
   WebRTC handshake over public MQTT brokers. The brokers only see encrypted handshakes of a few
   KB, never a file or a file name.
3. Then the browsers connect to each other and the files go over a WebRTC data channel, encrypted
   with DTLS. The DTLS fingerprints are part of the encrypted handshake, so a broker can't put
   itself in the middle.
4. The receiver confirms what it has written, and the sender never runs more than 16 MB ahead. A
   dropped download just asks for the rest, starting at the last byte it got.

The MQTT client and the QR encoder are written from scratch, both are in `index.html`.

## Hosting

Put `index.html` on anything with https, GitHub Pages is enough. Opened from disk the page works,
but the link then points at your own disk and there is no QR code.

It uses the public test brokers from EMQX, HiveMQ and Mosquitto, and one of them being up is
enough. They're free and come without guarantees, so for anything serious put your own broker in
`BROKERS` at the top of the script. It needs MQTT over secure websockets.

## Notes

- Anyone with the link can download while your tab is open, so treat it like a password.
- The two sides see each other's IP address, that's what a direct connection is. The brokers and
  the STUN servers (Cloudflare, Google) see it too.
- Some networks, mostly mobile carriers and offices, block direct connections. A TURN server fixes
  that and can be set under **Network**. It only passes on encrypted data.
- Firefox and Safari have no save dialog for pages, so big files go to a private scratch folder
  first and take up space twice until the page is opened again a day or more later. Safari before
  26 keeps them in memory instead.
- The only thing saved in your browser is the TURN setting, in `localStorage` under
  `dgx:share:v1`.

## License

(c) 2026 draggex. MIT license, see [LICENSE](LICENSE).
