# File share

Drop files, send the link and a code, and they stream straight from your browser to the other one.
It only works between two devices on the same network, usually the same wifi. No upload, no account,
no size limit. One HTML file, no dependencies.

## What it does

- Files, multiple files or whole folders, by drag and drop, picker or paste.
- The link comes with a QR code, for getting things onto a phone.
- No way to send a link? A short code like `4821-orbit-candle-river` does the same. Read it out or
  write it down, and type it into the page on the other device.
- You pick a code, or take the random one. The other side needs both the link and the code.
- Every link works for one person, once. Both sides see four safety words, compare them and confirm.
- Photos and videos are never compressed or re-encoded. Location, camera, dates and other metadata
  are removed from JPEG, PNG, WebP, MP4 and MOV files, or set it to **Keep** and every file goes out
  byte for byte as it is.
- Files get random names, that can be turned off.
- Files that can run code are marked and need a second click, and hidden file names are changed to
  visible ones.
- Every file gets a SHA-256 checksum, checked on arrival and shown on both sides.
- A minute after everything was received, the link stops working and both pages drop the keys. The
  sender's file list is emptied, too.
- The other side picks what to save, or saves everything at once. In Chrome and Edge on a computer,
  folders keep their structure.
- **Save as .zip** puts everything in one zip, with the folders, in any browser. Files go in
  unchanged and uncompressed, and the zip can be over 4 GB. If a file fails or is cancelled, the
  rest still makes a good zip.
- If the connection drops, it reconnects and the download continues where it stopped.
- Big files are written to disk as they arrive instead of filling up memory, in browsers that allow
  it.

The sender's tab has to stay open. Closing it ends the link for good.

## How it works

1. The link has a random 256 bit secret after the `#`. Browsers never send that part to a server.
2. Both sides have that secret, because it's in the link you sent. So there is no key to exchange
   first: each side derives the same room name and AES-256-GCM key from it (HKDF), and uses them to
   swap the WebRTC handshake over public MQTT brokers. The brokers only see encrypted handshakes of
   a few KB, never a file, a file name or the code. Each message is sealed to its room and
   recipient, and a repeated one is ignored.
3. The browsers connect over WebRTC, which has its own encryption (DTLS). Then they run
   [CPace](https://datatracker.ietf.org/doc/draft-irtf-cfrg-cpace/) with the code, a
   password-authenticated key exchange (PAKE). Each side sends a value made from the code and a
   random number, and both only end up with the same key if the codes match. That proves the
   receiver knows the code without sending it, and what is sent can't be used to try codes offline.
4. The result is tied to this exact connection (both DTLS fingerprints, in the order sender and
   receiver), to the room and to the link secret, and gives new AES-256-GCM keys for each direction.
   Messages are numbered, so one that is dropped, repeated or swapped breaks the seal. File names,
   files and all messages are sealed with them, inside the encryption WebRTC already does.
5. Both sides show four words made from those keys. If someone sat in the middle, the words would
   differ. Nothing about the files is sent before the sender clicks **Allow**, and the receiver
   doesn't get to see or save anything before clicking **They match**.
6. After that the link is used up. Only the browser that was let in can reconnect, with a key it got
   in step 4.

### The short code

It only exists after you click **Use a short code**, and it replaces both the link and the code.

1. The number says where to meet: the room name comes from it. It isn't secret, and anyone can read
   what is said in that room.
2. The three words are the secret. They never go anywhere, not even hashed, because there are few
   enough to try them all. They only go into CPace, in a run of its own.
3. The receiver has to prove first that it has the right words. Only then does the sender's page
   hand over the link and the code, sealed with the key from that run.
4. From there on it's the same as above: new connection, safety words, **Allow** and **They match**.

The first proof counts, right or wrong, and uses the code up. So a guess has a chance of 1 in 16.7
million, and after a wrong one you have to make a new code by hand. That goes both ways: someone
posing as the sender gets one guess for each code you type.

### The transfer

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
  and not on a server.
- **Someone with the link and the code.** You still see their safety words and have to let them in.
  Click **Deny** and the code changes.
- **A fake sender.** Someone on your network who has the link can pose as the sender. Every code you
  type is good for one guess on their side, after 10 the receiving page gives up. That's a counter
  in a tab as well, reloading starts it again. They can't show the right safety words.
- **The brokers.** They can block or delay the handshake, but can't read or change it. The transfer
  itself doesn't go through them.
- **Someone in the middle.** The keys are tied to this one connection, and the safety words would
  differ.
- **Broken or changed files.** Everything is sealed with AES-256-GCM on the way, and the finished
  file has to match the SHA-256 of what was sent. Click a checksum to copy it and compare.
- **Code sneaking into the page.** The content security policy lists the hash of the one script and
  the one stylesheet, so the browser won't run anything else. It only allows connections to the
  brokers, but it doesn't limit WebRTC. GitHub Pages can't send the header that forbids framing
  (`frame-ancestors`), so a script checks for it instead: inside another page, no buttons show up.
  That's best effort, not enforced by the browser.
- **Leftovers.** Both pages drop the link and the keys a minute after everything was received, or
  when the tab closes. The sender's file list goes too, the receiver still sees the names until the
  tab closes. That's cleaning up, not a guarantee, see below. The secret leaves the receiver's
  address bar once they're in, and files that had to be parked on disk are deleted (see Notes).

### What it doesn't protect against

- **A changed page.** You trust whoever serves it. If someone takes over the GitHub account, they
  can put up a different page. That's what the check below is for.
- **The person you send to.** Once they have a file it's theirs.
- **An infected computer or a bad browser extension.** Those see what you see, and get past
  everything the page does.
- **Being blocked.** Anyone on the brokers can burn a short code by guessing wrong, on purpose or
  not. If that keeps happening, use the link. Anyone with the link can lock it or crowd out others,
  and a broker can block or delay the handshake. They get no files that way. The page says when more
  than one person has the link open, **New link** gets rid of them.
- **Skipping the words.** If you click through without comparing, the code is all that's left.
- **Bad files.** The checksum says a file is what was sent, not that it's safe to open. The warning
  goes by the file ending. Zips and normal documents don't get one, and what's inside can still be
  harmful.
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
  The room name is derived from the secret with HKDF, the secret itself never shows up there and
  can't be worked out from it. The two browsers have to find each other somehow.
- **The other side** doesn't get your public IP from this page. Only local addresses are exchanged,
  and browsers normally hide those behind random `.local` names (mDNS). With IPv6, devices on the
  same network can see each other's address anyway. If you type in your local address yourself (see
  Notes), the other side gets that one as well, and nobody else.

The page uses no STUN or TURN server. Public addresses from the other side are ignored too, so a
crafted link can't make your browser connect to a server outside. Files go straight from one device
to the other, over the local network.

There is no tracking and no analytics, but no web page can hide your IP from every server it talks
to. If the brokers and the page's host shouldn't see it either, use a VPN that still allows local
connections.

### Checking the page

The page can't vouch for itself, and no browser compares it with this repo on its own, so you have
to check it yourself. [SHA256SUMS](SHA256SUMS) has the hash of the current `index.html`, this shows
what the site really serves (on Windows, run it in Git Bash):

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

After any change to `index.html`, run `node seal.mjs`. It needs Node 20.11 or newer and updates the
hashes and the allowed brokers in the security policy. Without that the browser refuses to run the
page.

## Notes

- Send the code separately from the link. Both in one message is only as safe as that message. A
  short code is all in one, so read it out or show it instead of posting it somewhere.
- Once the receiver was let in, reloading their page counts as a new person, so that needs a new
  link. Before that they just type the code again.
- Metadata in other types stays, like HEIC photos, PDFs and Office files. So does everything in
  photos and videos that the page can't take apart safely. The file list says for each file whether
  metadata was removed or kept. In videos only the picture and the sound stay. GPS tracks from
  drones and action cams are blanked, and so are subtitles and chapters. In photos only the blocks
  needed to show them stay, so content credentials (C2PA) go as well. Something written into the
  picture or its data stream stays. Photos lose extras like HDR layers and motion clips, the picture
  itself isn't touched. With **Keep** all of that stays.
- The page doesn't compress anything, but an iPhone does it before the page gets the file: videos
  picked from the photo library are compressed, and photos may be converted. For the original, save
  it to the Files app and pick it from there. For photos, setting the format to **Current** under
  **Options** in the picker works too.
- Both devices have to be on the same network. Cable and wifi on the same router is fine. Some
  routers and VPNs block the `.local` names (mDNS), often between cable and wifi. When that happens,
  both pages say what they think is wrong and ask for the local address of the device, like
  `192.168.1.23`. Type it in on both sides and it tries again. Only private addresses are taken. Guest wifi and access points with client
  isolation keep devices apart completely, and there is no way around that built in.
- If a page says the browser gives it no address, typing one in doesn't help. The browser needs UDP
  port 5353 for the `.local` names, and when another program keeps that port to itself, the browser
  stays silent. On Linux, `sudo ss -ulpn 'sport = :5353'` shows which program it is. Another browser
  like Firefox may just work. Allowing the microphone for the page in the browser's site settings
  gets around it: the browser then stops hiding the local address. The page never turns the
  microphone on, and the setting can go back afterwards.
- Up to 10,000 files at once. The list shows 500 and has a button for more.
- Needs Chrome or Edge 133, Firefox 130 or Safari 17.5, or newer. Those numbers come from what the
  browsers support. Tested so far: Chromium with automated tests, a photo from a PC to Safari on a
  real iPhone, and Firefox on a Linux PC. Not tested yet: big files on an iPhone and what happens
  when the phone is locked halfway.
- Firefox and Safari have no save dialog for pages, so big files go to a private scratch folder
  first. The copy is deleted five minutes after the file was saved, or the next time the page is
  opened if the tab was closed before that. Safari before 26 keeps them in memory instead.
- The only things saved in your browser are the two settings, in `localStorage` under
  `dgx:share:v1`.

## License

(c) 2026 draggex. MIT license, see [LICENSE](LICENSE).
