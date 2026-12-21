# File share

Drop files, send the link and a code, and they stream straight from your browser to the other one.
It only works between two devices on the same network, usually the same wifi. No upload, no account,
no size limit. One HTML file, no dependencies.

## What it does

- Files, multiple files or whole folders, by drag and drop, picker or paste.
- The link comes with a QR code, for getting things onto a phone.
- You pick a code, or take the random one. The other side needs both the link and the code.
- Every link works for one person, once. You see four safety words and let them in yourself.
- Location, camera, dates and other metadata are removed from JPEG, PNG, WebP, MP4 and MOV files,
  with some limits (see Notes), and files get random names. Both can be turned off.
- Every file gets a SHA-256 checksum, checked on arrival and shown on both sides.
- A minute after everything was received, the link stops working and the page drops the keys and the
  list.
- The other side picks what to save, or saves everything at once. In Chrome and Edge, folders keep
  their structure.
- If the connection drops, it reconnects and the download continues where it stopped.
- Big files are written to disk as they arrive instead of filling up memory, in browsers that allow
  it.

The sender's tab has to stay open. Closing it ends the link for good.

## How it works

1. The link has a random 256 bit secret after the `#`. Browsers never send that part to a server.
2. Both sides have that secret, because it's in the link you sent. So there is no key to exchange
   first: each side derives the same room name and AES-256-GCM key from it (HKDF), and uses them to
   swap the WebRTC handshake over public MQTT brokers. The brokers only see encrypted handshakes of
   a few KB, never a file, a file name or the code.
3. The browsers connect over WebRTC, which has its own encryption (DTLS). Then they run
   [CPace](https://datatracker.ietf.org/doc/draft-irtf-cfrg-cpace/) with the code, a
   password-authenticated key exchange (PAKE). Each side sends a value made from the code and a
   random number, and both only end up with the same key if the codes match. That proves the
   receiver knows the code without sending it, and what is sent can't be used to try codes offline.
4. The result is tied to this exact connection (both DTLS fingerprints) and to the link secret, and
   gives new AES-256-GCM keys for each direction. File names, files and all messages are sealed with
   them, inside the encryption WebRTC already does.
5. Both sides show four words made from those keys. If someone sat in the middle, the words would
   differ. Nothing about the files is sent before the sender clicks **Allow**.
6. After that the link is used up. Only the browser that was let in can reconnect, with a key it got
   in step 4.

The receiver confirms what it has written, and the sender never runs more than 16 MB ahead. A
dropped download just asks for the rest, starting at the last byte it got.

The MQTT client, the QR encoder and the CPace part are written from scratch, all in `index.html`.
CPace matches the X25519 test vectors in the draft.

## Security

### What it protects against

- **Someone who finds or guesses the link.** The secret in it is 256 bit, and without the code it
  doesn't get them your files. Your public IP isn't sent to the other side.
- **Someone guessing the code at the sender.** The sender's tab counts wrong codes, 5 lock the link
  until you set a new one. Reloading the receiving page doesn't reset that. It's a counter in a tab
  and not a server, and it doesn't cover someone who poses as the sender, see below.
- **Someone with the link and the code.** You still see their safety words and have to let them in.
  Click **Deny** and the code changes.
- **The brokers.** They can block or delay a transfer, but can't read or change it.
- **Someone in the middle.** The keys are tied to this one connection, and the safety words would
  differ.
- **Broken or changed files.** Everything is sealed with AES-256-GCM on the way, and the finished
  file has to match the SHA-256 of what was sent. Click a checksum to copy it and compare.
- **Code sneaking into the page.** The content security policy lists the hash of the one script and
  the one stylesheet, so the browser won't run anything else. Apart from WebRTC, which these
  policies don't cover, it only allows connections to the brokers. The page itself refuses to run
  inside another page, since GitHub Pages can't send the header for that.
- **Leftovers.** The page drops the link, the keys and the file list a minute after everything was
  received, or when the tab closes. That's cleaning up, not a guarantee, see below. The secret
  leaves the receiver's address bar once they're in, and files that had to be parked on disk are
  deleted.

### What it doesn't protect against

- **A changed page.** You trust whoever serves it. If someone takes over the GitHub account, they
  can put up a different page. That's what the check below is for.
- **The person you send to.** Once they have a file it's theirs.
- **An infected computer or a bad browser extension.** Those see what you see.
- **A fake sender.** Someone on your network who has the link can pose as the sender. Tries on that
  side aren't limited yet, so they could work out a short code after you typed it. If files show up
  before you compared the safety words, don't save them, and pick a longer code if the link may have
  leaked.
- **Being blocked.** Anyone with the link can lock it or keep others out, and a broker can block or
  delay the handshake. They get no files that way.
- **Skipping the words.** If you click Allow without comparing, the code is all that's left.
- **Bad files.** The checksum says a file is what was sent, not that it's safe to open.
- **Perfect wiping.** A page can overwrite its own copy of a key, but not what the browser copied,
  swapped to disk or put in its history. JavaScript can't promise that memory is clean. The
  downloads stay, too.
- **IP addresses.** See below.

Nobody has audited this. For things that could get someone hurt, use something that was.

### Who sees what

- **The page's host** (GitHub, if it's on GitHub Pages) sees your IP when you open the page, but not
  the part of the link after the `#`.
- **The brokers** see the public IP of both sides, that they use the same room, and when. They're
  public, so others connected to them may see the room name and the timing as well, but not the IPs.
  The two browsers have to find each other somehow.
- **The other side** doesn't get your public IP from this page. Only local addresses are exchanged,
  and browsers hide those behind random `.local` names (mDNS). With IPv6, devices on the same
  network can see each other's address anyway.

The page uses no STUN or TURN server. Public addresses from the other side are ignored too, so a
crafted link can't make your browser connect to a server outside. Files never leave your network.

There is no tracking and no analytics, but no web page can hide your IP from every server it talks
to. If the brokers and the page's host shouldn't see it either, use a VPN.

### Checking the page

The page can't vouch for itself, so check it from outside. [SHA256SUMS](SHA256SUMS) has the hash of
the current `index.html`, this shows what the site really serves:

```sh
curl -s https://draggex.github.io/file-share/ | sha256sum
```

Releases are signed by GitHub Actions and logged publicly (Sigstore). This proves that a downloaded
`index.html` came from this repo:

```sh
gh attestation verify index.html --repo draggex/file-share
```

The safest way is to check a release once and host that file yourself.

### Found a hole?

Please don't open a public issue. Use **Report a vulnerability** under the repo's Security tab.

## Hosting

Put `index.html` on anything with https, GitHub Pages is enough. Opened from disk the page works,
but the link then points at your own disk and there is no QR code.

It uses the public test brokers from EMQX, HiveMQ and Mosquitto, and one of them being up is enough.
They're free and come without guarantees, so for anything serious put your own broker in `BROKERS`
at the top of the script. It needs MQTT over secure websockets.

After any change to `index.html`, run `node seal.mjs`. It updates the hashes in the security policy,
without that the browser refuses to run the page.

## Notes

- Send the code separately from the link. Both in one message is only as safe as that message.
- Reloading the receiving page counts as a new person, so it needs a new link.
- Metadata in other types stays, like HEIC photos, PDFs and Office files. The file list says which
  files were cleaned. In videos, only the usual metadata fields are cleared: drones and action cams
  can keep GPS in a track of its own, and that stays. Photos lose extras like HDR layers and motion
  clips, the picture itself isn't touched.
- Both devices have to be on the same network. Guest wifi and access points with client isolation
  keep devices apart, and some networks and VPNs block the `.local` names (mDNS). Then it doesn't
  work, there is no way around it built in.
- Needs Chrome or Edge 133, Firefox 130 or Safari 17, or newer.
- Firefox and Safari have no save dialog for pages, so big files go to a private scratch folder
  first and take up space twice until the page is opened again a day or more later. Safari before 26
  keeps them in memory instead.
- The only things saved in your browser are the two checkboxes, in `localStorage` under
  `dgx:share:v1`.

## License

(c) 2026 draggex. MIT license, see [LICENSE](LICENSE).
