# File share

Drop files, send the link and a code, and they stream straight from your browser to the other one.
No upload, no account, no size limit. One HTML file, no build, no dependencies.

## What it does

- Files, multiple files or whole folders, by drag and drop, picker or paste.
- The link comes with a QR code, for getting things onto a phone.
- You pick a code, or take the random one. The other side needs both the link and the code.
- Every link works for one person, once. You see four safety words and let them in yourself.
- Location, camera, dates and other metadata are removed from JPEG, PNG, WebP, MP4 and MOV files,
  and files get random names. Both can be turned off.
- The other side picks what to save, or saves everything at once. In Chrome and Edge, folders keep
  their structure.
- If the connection drops, it reconnects and the download continues where it stopped.
- Big files are written to disk as they arrive instead of filling up memory, in browsers that
  allow it.

The sender's tab has to stay open. Closing it ends the link for good.

## How it works

1. The link has a random 256 bit secret after the `#`. Browsers never send that part to a server.
2. Both sides derive a room name and an AES-256-GCM key from it (HKDF), and use them to swap the
   WebRTC handshake over public MQTT brokers. The brokers only see encrypted handshakes of a few
   KB, never a file, a file name or the code.
3. The browsers connect over WebRTC, which has its own encryption (DTLS). Then they run
   [CPace](https://datatracker.ietf.org/doc/draft-irtf-cfrg-cpace/) with the code. The code itself
   is never sent, and what is sent can't be used to try codes offline. The only way to guess is to
   ask the sender, and the link locks after 5 wrong codes.
4. The result is tied to this exact connection (both DTLS fingerprints) and to the link secret, and
   gives new AES-256-GCM keys for each direction. File names, files and all messages are sealed
   with them, inside the encryption WebRTC already does.
5. Both sides show four words made from those keys. If someone sat in the middle, the words would
   differ. Nothing about the files is sent before the sender clicks **Allow**.
6. After that the link is used up. Only the browser that was let in can reconnect, with a key it
   got in step 4.

The receiver confirms what it has written, and the sender never runs more than 16 MB ahead. A
dropped download just asks for the rest, starting at the last byte it got.

The MQTT client, the QR encoder and the CPace part are written from scratch, all in `index.html`.
CPace matches the X25519 test vectors in the draft. Nobody has audited this code.

## Who sees what

- **The page's host** (GitHub, if it's on GitHub Pages) sees your IP when you open the page, but
  not the part of the link after the `#`.
- **The brokers** see the IP of both sides, and that they use the same room.
- **The STUN server** (Cloudflare) sees the IP of both sides. It isn't used when you hide your IP.
- **The other side** sees your IP, that's what a direct connection is. Someone who has the link but
  not the code can see it too. With a TURN server and **Hide my IP** under **Network**, they only
  see the TURN server. That covers the side that turns it on.
- **The TURN server**, if you set one, sees the IP of both sides and how much is sent.

There is no tracking and no analytics, but no web page can hide your IP from every server it talks
to. If that matters, use a VPN.

## Hosting

Put `index.html` on anything with https, GitHub Pages is enough. Opened from disk the page works,
but the link then points at your own disk and there is no QR code.

It uses the public test brokers from EMQX, HiveMQ and Mosquitto, and one of them being up is
enough. They're free and come without guarantees, so for anything serious put your own broker in
`BROKERS` at the top of the script. It needs MQTT over secure websockets.

## Notes

- Send the code separately from the link. Both in one message is only as safe as that message.
- Reloading the receiving page counts as a new person, so it needs a new link.
- Metadata in other types stays, like HEIC photos, PDFs and Office files. The file list says which
  files were cleaned. Photos lose extras like HDR layers and motion clips, the picture itself isn't
  touched.
- Some networks, mostly mobile carriers and offices, block direct connections. A TURN server fixes
  that.
- Needs Chrome or Edge 133, Firefox 130 or Safari 17, or newer.
- Firefox and Safari have no save dialog for pages, so big files go to a private scratch folder
  first and take up space twice until the page is opened again a day or more later. Safari before
  26 keeps them in memory instead.
- The only things saved in your browser are the TURN server and the checkboxes, in `localStorage` under
  `dgx:share:v1`.

## License

(c) 2026 draggex. MIT license, see [LICENSE](LICENSE).
