import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { setMyLocation, updateMyProfile } from "@/lib/twiggy.functions";

/** Set where you are: ask the browser, or type any town or city. */
export function LocationPicker({ current }: { current: string }) {
  const queryClient = useQueryClient();
  const saveCoords = useServerFn(setMyLocation);
  const saveProfile = useServerFn(updateMyProfile);
  const [town, setTown] = useState("");
  const [locating, setLocating] = useState(false);

  const save = useMutation({
    mutationFn: (v: { city: string } | { lat: number; lng: number }) =>
      "city" in v ? saveProfile({ data: v }) : saveCoords({ data: v }),
    onSuccess: async (res) => {
      if (!res.ok) return void toast.error(res.error);
      toast.success("Location updated");
      setTown("");
      await queryClient.invalidateQueries();
    },
    onError: () => toast.error("Could not save your location"),
  });

  const detect = () => {
    if (!navigator.geolocation)
      return void toast.error("This browser can't detect location. Type your town instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        save.mutate({ lat: coords.latitude, lng: coords.longitude });
      },
      () => {
        setLocating(false);
        toast.error("Location permission was not given. Type your town instead.");
      },
      { timeout: 10_000 },
    );
  };

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-1.5 text-sm text-foreground">
        <MapPin size={14} className="text-primary" /> {current}
      </p>
      <button
        type="button"
        onClick={detect}
        disabled={locating || save.isPending}
        className="btn-secondary w-full py-2.5"
      >
        <LocateFixed size={15} /> {locating ? "Locating…" : "Use my current location"}
      </button>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (town.trim()) save.mutate({ city: town.trim() });
        }}
      >
        <input
          aria-label="Town or city"
          className="input-field min-w-0 flex-1"
          placeholder="Or type any town or city"
          maxLength={100}
          value={town}
          onChange={(e) => setTown(e.target.value)}
        />
        <button type="submit" disabled={!town.trim() || save.isPending} className="btn-primary">
          Set
        </button>
      </form>
    </div>
  );
}
