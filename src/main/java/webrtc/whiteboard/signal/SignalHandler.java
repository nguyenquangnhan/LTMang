package webrtc.whiteboard.signal;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import java.io.IOException;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class SignalHandler extends TextWebSocketHandler {
  private final ObjectMapper om = new ObjectMapper();

  private final Map<String, Set<String>> roomPeers = new ConcurrentHashMap<>();
  private final Map<String, WebSocketSession> peers = new ConcurrentHashMap<>();
  private final Map<WebSocketSession, String> sessionPeer = new ConcurrentHashMap<>();
  private final Map<String, String> peerRoom = new ConcurrentHashMap<>();

  @Override
  public void afterConnectionClosed(WebSocketSession session, CloseStatus status) throws Exception {
    handleLeave(session);
  }

  @Override
  public void handleTransportError(WebSocketSession session, Throwable exception) throws Exception {
    handleLeave(session);
  }

  @Override
  protected void handleTextMessage(WebSocketSession session, TextMessage message) throws Exception {
    SignalMessage msg = om.readValue(message.getPayload(), SignalMessage.class);
    switch (msg.type) {
      case "join" -> handleJoin(session, msg);
      case "offer", "answer", "ice" -> forward(msg);
      case "leave" -> handleLeave(session);
      default -> send(session, Map.of("type","error","reason","unknown_type"));
    }
  }

  private void handleJoin(WebSocketSession session, SignalMessage msg) throws IOException {
    String roomId = (msg.roomId == null || msg.roomId.isBlank()) ? "default" : msg.roomId;
    String peerId = UUID.randomUUID().toString();

    peers.put(peerId, session);
    sessionPeer.put(session, peerId);
    peerRoom.put(peerId, roomId);
    roomPeers.computeIfAbsent(roomId, k -> ConcurrentHashMap.newKeySet()).add(peerId);

    List<String> others = new ArrayList<>(roomPeers.get(roomId));
    others.remove(peerId);

    send(session, Map.of(
      "type","join-ok",
      "peerId", peerId,
      "roomId", roomId,
      "peers", others
    ));

    // notify others
    for (String otherId : others) {
      WebSocketSession other = peers.get(otherId);
      if (other != null && other.isOpen()) {
        send(other, Map.of("type","peer-joined","peerId", peerId));
      }
    }
  }

  private void forward(SignalMessage msg) throws IOException {
    if (msg.to == null) return;
    WebSocketSession target = peers.get(msg.to);
    if (target != null && target.isOpen()) {
      Map<String, Object> envelope = new HashMap<>();
      envelope.put("type", msg.type);
      envelope.put("from", msg.from);
      envelope.put("data", msg.data);
      target.sendMessage(new TextMessage(om.writeValueAsString(envelope)));
    }
  }

  private void handleLeave(WebSocketSession session) throws IOException {
    String peerId = sessionPeer.remove(session);
    if (peerId == null) return;
    peers.remove(peerId);
    String roomId = peerRoom.remove(peerId);
    if (roomId != null) {
      Set<String> set = roomPeers.getOrDefault(roomId, Collections.emptySet());
      set.remove(peerId);
      for (String otherId : set) {
        WebSocketSession other = peers.get(otherId);
        if (other != null && other.isOpen()) {
          send(other, Map.of("type","peer-left","peerId", peerId));
        }
      }
      if (set.isEmpty()) roomPeers.remove(roomId);
    }
    if (session.isOpen()) session.close();
  }

  private void send(WebSocketSession s, Map<String, ?> obj) throws IOException {
    s.sendMessage(new TextMessage(om.writeValueAsString(obj)));
  }
}
