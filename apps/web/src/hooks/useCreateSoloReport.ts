import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/api";
import { backgroundTasksScopeOptions, soloReportOptions } from "@/api/queries";

export function useCreateSoloReport(userId: string, threadId: string, onStarted?: () => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => client.soloReport.create({ id: threadId }),
    onSuccess: (state) => {
      queryClient.setQueryData(soloReportOptions(userId, threadId).queryKey, state);
      void queryClient.invalidateQueries({ queryKey: backgroundTasksScopeOptions.queryKey });
      onStarted?.();
    },
  });
}
