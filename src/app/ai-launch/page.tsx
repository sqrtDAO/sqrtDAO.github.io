import { Suspense } from "react";
import MainnetHeader from "@/components/MainnetHeader/MainnetHeader";
import BlueprintFlow from "@/components/AiSetup/BlueprintFlow";

const BlueprintPage = () => (
  <div className="flex h-dvh flex-col overflow-y-auto bg-canvas">
    <Suspense>
      <MainnetHeader />
      <BlueprintFlow />
    </Suspense>
  </div>
);

export default BlueprintPage;
