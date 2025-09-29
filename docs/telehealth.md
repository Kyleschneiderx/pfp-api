# Telehealth (WebRTC)

This system uses Twilio Programmable Video for WebRTC-based telehealth functionality. It provides secure video/audio communication between users.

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
