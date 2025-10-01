package webrtc.whiteboard.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

  private final webrtc.whiteboard.signal.SignalHandler signalHandler;

  public WebSocketConfig(webrtc.whiteboard.signal.SignalHandler signalHandler) {
    this.signalHandler = signalHandler;
  }

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    registry.addHandler(signalHandler, "/ws").setAllowedOrigins("*");
  }
}
