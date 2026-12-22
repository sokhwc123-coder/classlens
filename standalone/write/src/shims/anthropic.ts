// 체험판은 실제 AI(Claude)를 부르지 않는다. 이 클래스는 쓰이지 않도록 AI_PROVIDER=mock 으로 빌드한다.
import { WriteAiError, type CoachContext, type VivaContext, type WriteAiProvider } from "@/lib/write/ai/provider";
export class AnthropicWriteProvider implements WriteAiProvider {
  readonly name = "ai" as const;
  readonly model = "none";
  async coach(_c: CoachContext): Promise<never> {
    throw new WriteAiError("standalone", "체험판에서는 실제 AI를 쓰지 않습니다.");
  }
  async viva(_c: VivaContext): Promise<never> {
    throw new WriteAiError("standalone", "체험판에서는 실제 AI를 쓰지 않습니다.");
  }
}
