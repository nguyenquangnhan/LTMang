package webrtc.whiteboard.signal;

import com.fasterxml.jackson.databind.JsonNode;

public class SignalMessage {
  public String type;    // join, offer, answer, ice, leave
  public String roomId;  // room identifier
  public String from;    // sender peerId
  public String to;      // target peerId (for offer/answer/ice)
  public JsonNode data;  // payload
}
