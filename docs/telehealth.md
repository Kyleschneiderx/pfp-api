# Telehealth (WebRTC)

This system uses WebRTC with a custom Socket.IO signaling server to provide secure peer-to-peer audio/video communication between users.
For NAT traversal and reliable connectivity, Twilio’s STUN and TURN servers are used.

## Signaling Server

A signaling server is implemented using Socket.IO to facilitate the exchange of WebRTC offer/answer and ICE candidates between peers.

## Events

### Listeners

-   offer - Fired when another participant has created an SDP offer. Your client must call setRemoteDescription(offer) and respond with an answer.
-   answer - Fired when the remote participant replies with an SDP answer. Your client must call setRemoteDescription(answer) to complete the WebRTC handshake.
-   candidate - Fired when the remote participant’s ICE candidate is discovered. Add this to your RTCPeerConnection using addIceCandidate method.
-   ice_servers - Emitted by the server after you connect. Contains the list of STUN/TURN servers to pass into new RTCPeerConnection({ iceServers }).
-   server_error - Fired when the signaling server encounters an error (invalid room, missing data, etc.). Can be shown to the user or logged for debugging.

### Emitters

-   join - Sent by a client to join a specific meeting room.
-   offer - Sent by the offerer after calling createOffer() and setLocalDescription(). Lets the other participant know your SDP capabilities and media.
-   answer - Sent by the answerer after calling createAnswer() and setLocalDescription(). Completes the offer/answer handshake.
-   candidate - Sent when the client’s pc.onicecandidate fires. Provides new ICE candidates to the other peer for NAT traversal.

## Implementation

The frontend uses WebRTC APIs (RTCPeerConnection, MediaStream, getUserMedia) together with the custom Socket.IO signaling server to establish secure peer-to-peer audio/video communication. This on the case of JS only, please check the equivalent methods or functionality on your respective language or tech stack.

1.  Join Room

    -   The client connects to the signaling server via Socket.IO.
    -   Emit a join event with the roomId so the server knows which room to place the client in.

    ```javascript
    socket.emit('join', { roomId: 'abc123' });
    ```

2.  Initialize Peer Connection

    -   When the server emits ice_servers, use it to configure the RTCPeerConnection.

    ```javascript
    socket.on('ice_servers', ({ iceServers }) => {
        pc = new RTCPeerConnection({ iceServers });
    });
    ```

    -   Attach local audio/video tracks:

    ```javascript
    const localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: true });
    localStream.getTracks().forEach((track) => pc.addTrack(track, localStream));
    ```

    -   Play your own preview in a `<video>` element:

    ```html
    <video autoplay muted playsinline id="localVideo"></video>
    ```

    ```javascript
    document.getElementById('localVideo').srcObject = localStream;
    ```

3.  Offer/Answer Exchange

    Typically the first one to enter the room will send the offer and then wait for their answer then attach their sdp to your PeerConnection. Basically you can just send an offer when you join the room then the rest of the participant should give an answer to that offer.

    -   If you are the offerer (typically the first to join):

    ```javascript
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    socket.emit('offer', { sdp: offer });
    ```

    -   If you receive an offer:

    ```javascript
    socket.on('offer', async ({ sdp }) => {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit('answer', { sdp: answer });
    });
    ```

    -   If you receive an answer:

    ```javascript
    socket.on('answer', async ({ sdp }) => {
        await pc.setRemoteDescription(new RTCSessionDescription(sdp));
    });
    ```

4.  ICE Candidate Exchange

    -   Send your ICE candidates:

    ```javascript
    pc.onicecandidate = (event) => {
        if (event.candidate) {
            socket.emit('candidate', { candidate: event.candidate });
        }
    };
    ```

    -   Listen for remote ICE candidates:

    ```javascript
    socket.on('candidate', async ({ candidate }) => {
        try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (err) {
            console.error('Error adding received ice candidate', err);
        }
    });
    ```

5.  Remote Stream Handling

    -   When the remote participant adds tracks:

    ```javascript
    pc.ontrack = (event) => {
        const [remoteStream] = event.streams;
        const remoteVideo = document.getElementById('remoteVideo');
        if (remoteVideo) {
            remoteVideo.srcObject = remoteStream;
        }
    };
    ```

    -   HTML for remote video:

    ```html
    <video autoplay playsinline id="remoteVideo"></video>
    ```

6.  Error Handling
    -   If server_error is emitted, show a user-friendly message or log it:
    ```javascript
    socket.on('server_error', ({ message }) => {
        console.error('Server error:', message);
        alert('Unable to join room. Please try again.');
    });
    ```

## Transcription (Provider side only)

This telehealth system includes optional real-time transcription to support SOAP notes and accessibility needs.

-   Provider-Controlled

    -   Transcription can only be initiated by the provider (not the patient).
    -   In the current setup, transcription begins automatically once the provider joins the room.

    -   Patients have no ability to trigger or stop transcription.

-   Audio Routing

    -   Both local (provider) and remote (patient) audio streams are captured using the Web Audio API (AudioContext + AudioWorklet).

    -   Captured audio is converted into PCM chunks and sent securely to the backend via Socket.IO.

    -   The backend processes the audio using a transcription service (e.g., Whisper).

-   Encryption & Storage

    -   Transcribed audio and resulting SOAP notes are encrypted before storage.

    -   A rotational encryption key scheme is used:

        -   A single master key manages rotation.

        -   Derived keys are rotated periodically for data at rest (transcripts, notes, metadata).

    -   This ensures that even if one encryption key is compromised, previously stored transcripts remain secure.

-   Compliance Note

    -   Transcription data, like all PHI (Protected Health Information), is encrypted both in transit (TLS) and at rest (AES with key rotation).

    -   Access to transcripts is restricted to authenticated providers with proper authorization.
